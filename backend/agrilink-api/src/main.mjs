import { listProduce } from "./produce-listings.mjs";
import { farmerApi } from "./farmer.mjs";
import { Account, Client, TablesDB, Storage, Users, ID, Query, Permission, Role } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { resolveProductShop, assert, fail, roles, labelFor, identityLabel, isAdmin, isDepartment, canRead, shopTables, reportStates, orderTransitions, validateImage } from './policy.mjs';
const MODEL='intfloat/multilingual-e5-small',DIMENSIONS=384;

const schema=JSON.parse(readFileSync(new URL('./schema.json',import.meta.url),'utf8'));
const DB='agrilink',BUCKET='agricultural-documents';
const EXCEL_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const schemas=new Map(schema.collections.map(c=>[c.id,c]));
const hash=value=>createHash('sha256').update(value).digest('hex');
const adminPermissions=['read("label:superadmin")','read("label:departmentadmin")'];
const readIdentity=(role,userId)=>Permission.read(Role.label(identityLabel(role,userId)));
const text=z.string().trim().min(1);
const id=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/);
const roleSchema=z.enum(roles);
const validators=new Map(schema.collections.map(c=>[c.id,z.object(Object.fromEntries(c.attributes.map(a=>{
  let v=a.type==='boolean'?z.boolean():a.type==='integer'?z.number().int():a.type==='double'?z.number().finite():a.type==='datetime'?z.iso.datetime({offset:true}):z.string().max(a.size??100000);
  if(a.required&&['string','mediumtext'].includes(a.type))v=v.min(1);
  if(a.array)v=z.array(v).max(a.key==='embedding'?384:100);
  return [a.key,a.required?v:v.nullable().optional()];
}))).strict()]));
const shopWritable=['name','ownerName','phone','address','city','township','village','latitude','longitude','openingHours','description','logoId','verificationFileIds'];
const productWritable=['stock','name','description','categoryId','category','price','unit','imageIds','available'];
const knowledgeWritable=['title','description','category','cropType','language','source','publicationDate','author','fileId','content'];
const cleanRecord=row=>Object.fromEntries(Object.entries(row).filter(([key])=>!['trackingHash','idempotencyKey','owner_token_hash','recovery_code'].includes(key)).map(([key,value])=>[key,key==='approvalStatus'?'approved':value]));
const pick=(data,keys)=>Object.fromEntries(Object.entries(data).filter(([key])=>keys.includes(key)));

export default async function handler({req,res,error:logError}){
  const client=new Client().setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT||schema.endpoint).setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID||schema.projectId).setKey(req.headers['x-appwrite-key']||'');
  const db=new TablesDB(client),storage=new Storage(client),users=new Users(client);
  const base=tableId=>({databaseId:DB,tableId});
  const get=(tableId,rowId,transactionId)=>db.getRow({...base(tableId),rowId,transactionId});
  const list=(tableId,queries=[],transactionId)=>db.listRows({...base(tableId),queries,transactionId});
  const create=(tableId,data,rowId=ID.unique(),permissions=[],transactionId)=>db.createRow({...base(tableId),rowId,data,permissions,transactionId});
  const update=(tableId,rowId,data,transactionId,permissions)=>db.updateRow({...base(tableId),rowId,data,transactionId,permissions});
  const remove=(tableId,rowId,transactionId)=>db.deleteRow({...base(tableId),rowId,transactionId});
  const syncOfficerAssignments=async(p,responsibilities,tx)=>{
    const previous=await list('officer_assignments',[Query.equal('officerId',p.userId),Query.limit(100)],tx);
    const description=responsibilities??previous.rows[0]?.responsibilities??'';
    for(const row of previous.rows)await remove('officer_assignments',row.$id,tx);
    if(p.role==='agriculture_officer')for(const township of p.townships??[])await create('officer_assignments',{officerId:p.userId,township,region:p.region||'',responsibilities:description},hash(`${p.userId}:${township}`).slice(0,36),[readIdentity(p.role,p.userId)],tx);
  };
  const audit=(p,action,resource,resourceId,transactionId)=>create('audit_logs',{actorId:p?.userId||'anonymous',action,resource,resourceId,occurredAt:new Date().toISOString()},ID.unique(),[],transactionId);
  const transaction=async operation=>{const tx=await db.createTransaction({ttl:120});try{const result=await operation(tx.$id);await db.updateTransaction({transactionId:tx.$id,commit:true});return result;}catch(e){try{await db.updateTransaction({transactionId:tx.$id,rollback:true});}catch{}throw e;}};
  const limit=async(key,max,seconds=60)=>{
    const window=Math.floor(Date.now()/1000/seconds);const rowId=hash(`${key}:${window}`).slice(0,36);
    try{await create('rate_limits',{count:0,expiresAt:new Date((window+1)*seconds*1000).toISOString()},rowId,[]);}catch(e){if(e.code!==409)throw e;}
    try{await db.incrementRowColumn({...base('rate_limits'),rowId,column:'count',value:1,max});}catch(e){if(e.code===400||e.code===409)fail('Too many requests. Please try again later.',429);throw e;}
  };
  const collect=async(table,queries=[])=>{const rows=[];let cursor;do{const page=await list(table,[...queries,Query.limit(100),...(cursor?[Query.cursorAfter(cursor)]:[])]);rows.push(...page.rows);cursor=page.rows.length===100?page.rows.at(-1).$id:null;assert(rows.length<=100000,'Dataset exceeds the interactive analytics limit. Export or narrow the query.',422);}while(cursor);return rows;};
  let user,profile;
  const endpointPath=req.path?.split('?')[0]||'/';
  const parts=endpointPath.split('/').filter(Boolean);
  const query=req.query??{};
  let body;
  try{
    body=req.bodyText?JSON.parse(req.bodyText):{};
    if(typeof body==='string')body=JSON.parse(body);
    body??={};
    assert(JSON.stringify(body).length<15000000,'Request is too large',413);
    const method=req.method||'POST';
    // No API-key caller can impersonate a staff member: all staff paths verify a real session JWT.
    const jwt=req.headers['x-appwrite-user-jwt'];
    const sessionClient=new Client().setEndpoint(schema.endpoint).setProject(schema.projectId);
    if(jwt){sessionClient.setJWT(jwt);user=await new Account(sessionClient).get();profile=await get('staff_profiles',user.$id);assert(user.status&&profile.active&&roles.includes(profile.role)&&user.labels.includes(labelFor(profile.role)),'Staff account is inactive or unauthorized');}
    const requireStaff=()=>assert(profile,'Please sign in',401);
    const requireAdmin=()=>{requireStaff();assert(isAdmin(profile));};
    const requireDepartment=()=>{requireStaff();assert(isDepartment(profile));};
    const searchData=data=>({...data,searchText:Object.values(data).filter(v=>typeof v==='string').join(' ').slice(0,2048)});
    const scope=(table,p=profile)=>{
      if(table==='disease_detections'){requireAdmin();return [];}
      requireStaff();assert(schemas.has(table)&&!['rate_limits','knowledge_sync_state'].includes(table),'Unknown resource',404);
      if(isAdmin(p))return [];
      if(table==='staff_profiles'||table==='notifications')return [Query.equal('userId',p.userId)];
      if(p.role==='shop_owner'){assert(table==='shops'||shopTables.includes(table)||table==='shop_orders');return [Query.equal(table==='shops'?'ownerId':table==='shop_orders'?'shop_id':'shopId',table==='shops'?p.userId:p.shopId||'unassigned')];}
      if(p.role==='agriculture_officer'){
        if(['knowledge_documents','knowledge_chunks','disease_knowledge','announcements','agricultural_locations'].includes(table))return [];
        if(['crop_reports','service_requests'].includes(table)){const filters=[Query.equal('assignedOfficerId',p.userId),...(p.townships?.length?[Query.equal('township',p.townships)]:[])];return filters.length===1?filters:[Query.or(filters)];}
        if(table==='officer_assignments')return [Query.equal('officerId',p.userId)];
      }fail('Forbidden',403);
    };
    const readable=async(table,rowId)=>{const row=await get(table,id.parse(rowId));assert(canRead(profile,table,row));return row;};
    const visibleShopOrders=async()=>{
      const rows=await collect('shop_orders',scope('shop_orders'));
      return rows.map(row=>{
        const createdAt=row.created_at||row.$createdAt;
        const {owner_user_id,...publicFields}=cleanRecord(row);
        return {...publicFields,$id:row.$id,$createdAt:createdAt,$updatedAt:row.$updatedAt||createdAt,
          reference:row.order_id||row.$id,
          township:row.town_id||'',
          customerName:row.customer_name||row.customerName||`Farmer ${String(owner_user_id||'').slice(-6)}`,
          phone:row.farmer_phone||row.phone||'',total:row.total_mmk??row.total,source:'shop_orders'};
      }).sort((a,b)=>String(b.$createdAt).localeCompare(String(a.$createdAt)));
    };
    const detectionRecord=row=>({...cleanRecord(row),$createdAt:row.createdAt||row.$createdAt,cropType:row.plant||'',aiDiseasePrediction:row.disease||'',aiConfidence:row.confidence,submittedAt:row.createdAt||row.$createdAt});
    const ownFile=async(fileId,kind)=>{const file=await get('file_records',id.parse(fileId));assert(file.ownerId===profile.userId||isAdmin(profile),'This file belongs to another account');assert(file.kind===kind,'Incorrect file category');return file;};
    const validateLinkedFiles=async(table,data,old)=>{
      if(table==='products'&&data.imageIds)for(const fileId of data.imageIds){if((old?.imageIds??[]).includes(fileId)){const file=await get('file_records',id.parse(fileId));assert(file.kind==='product-images','Incorrect file category');}else await ownFile(fileId,'product-images');}
      if(table==='shops'){if(data.logoId)await ownFile(data.logoId,'product-images');for(const fileId of data.verificationFileIds??[])await ownFile(fileId,'shop-verification-documents');}
      if(table==='knowledge_documents'&&data.fileId){const file=await ownFile(data.fileId,'agricultural-documents');assert(file.mime===EXCEL_MIME,'Knowledge documents must be Excel (.xlsx) files',415);}
    };
    const saveFile=async(file,kind,ownerId,entityId='')=>{
      const spec=schema.buckets.find(b=>b.id===kind);assert(spec,'Unknown storage category');
      const input=z.object({name:z.string().min(1).max(255).regex(/^[^/\\\u0000]+$/),content:z.string().min(1).max(14000000)}).strict().parse(file);
      const ext=input.name.split('.').at(-1).toLowerCase();assert(spec.extensions.includes(ext),'File extension is not allowed');
      const bytes=Buffer.from(input.content,'base64');assert(bytes.length>0&&bytes.length<=spec.max,'File exceeds the upload size limit',413);
      const image=['jpg','jpeg','png','webp'].includes(ext);
      if(image)assert(validateImage(bytes,ext),'Image signature does not match the file extension',415);
      if(ext==='pdf')assert(bytes.subarray(0,5).toString()==='%PDF-','Invalid PDF file',415);
      if(ext==='docx')assert(bytes.subarray(0,2).toString()==='PK','Invalid DOCX file',415);
      if(ext==='xlsx')assert(bytes.subarray(0,2).toString()==='PK','Invalid Excel file',415);
      if(ext==='json')JSON.parse(bytes.toString('utf8'));
      const mime={pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:EXCEL_MIME,txt:'text/plain',csv:'text/csv',json:'application/json',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[ext];
      const fileId=ID.unique();const permissions=[...adminPermissions,...(ownerId!=='anonymous'?[readIdentity(profile.role,ownerId)]:[])];
      await storage.createFile({bucketId:BUCKET,fileId,file:InputFile.fromBuffer(bytes,input.name),permissions});
      try{await create('file_records',{ownerId,kind,entityId,name:input.name,mime,size:bytes.length,bucketId:BUCKET},fileId,permissions);}catch(e){await storage.deleteFile({bucketId:BUCKET,fileId});throw e;}
      return {id:fileId,name:input.name,mime,size:bytes.length};
    };

    if(endpointPath==='/health')return res.json({ok:true,projectId:schema.projectId,databaseId:DB,vectorBackend:schema.vectorBackend,embeddingModel:MODEL,embeddingDimensions:DIMENSIONS});
    if(endpointPath==='/auth/login'&&method==='POST'){
      const {email,password}=z.object({email:z.email().max(254),password:z.string().min(8).max(256)}).strict().parse(body);
      await limit('login:global',120,60);await limit(`login:${email.toLowerCase()}`,8,900);
      let session;
      try{
        session=await new Account(client).createEmailPasswordSession({email,password,duration:86400});
        const account=new Account(new Client().setEndpoint(schema.endpoint).setProject(schema.projectId).setSession(session.secret));
        const u=await account.get();const p=await get('staff_profiles',u.$id);
        assert(p.active&&roles.includes(p.role)&&u.labels.includes(labelFor(p.role)),'This account has no active staff role');
        return res.json({secret:session.secret,expire:session.expire,profile:p});
      }catch(e){if(session)try{await users.deleteSession({userId:session.userId,sessionId:session.$id});}catch{}if(e.status===403)throw e;fail('Invalid email, password, or inactive staff account',401);}
    }
    if(endpointPath==='/auth/recovery'&&method==='POST'){
      const {email,url}=z.object({email:z.email(),url:z.url()}).strict().parse(body);const target=new URL(url);assert(['http:','https:'].includes(target.protocol)&&target.pathname==='/reset-password','Invalid recovery URL');
      await limit('recovery:global',20,3600);await limit(`recovery:${email.toLowerCase()}`,3,3600);try{await new Account(client).createRecovery({email,url});}catch(error){if(error.code!==404)throw error;}return res.json({ok:true});
    }
    if(parts[0]==='public'){
      await limit('public:global',300,60);
      const farmer=farmerApi({get,list,create,update,remove,transaction,limit,hash,ID,Query});
      const farmerOrder=endpointPath==='/public/farmer/orders'&&method==='POST';
      let farmerContext;
      if(farmerOrder){farmerContext=await farmer.prepareOrder(body);if(farmerContext.existing)return res.json(farmerContext.existing);body=farmerContext.input;}
      else if(endpointPath.startsWith('/public/farmer/'))return farmer.handle(endpointPath,method,body,query,res);
      if(endpointPath==='/public/locations')return res.json(await list('agricultural_locations',[Query.limit(100),...(query.cursor?[Query.cursorAfter(id.parse(query.cursor))]:[])]));
      if(endpointPath==='/public/announcements'){const now=new Date().toISOString();const rows=await collect('announcements',[Query.equal('status','published')]);return res.json({rows:rows.filter(a=>(!a.publishAt||a.publishAt<=now)&&(!a.expiresAt||a.expiresAt>now))});}
      if(endpointPath==='/public/shops'){
        const rows=await list('shops',[Query.equal('status','verified'),...(query.township?[Query.equal('township',String(query.township).slice(0,120))]:[]),Query.limit(25),...(query.cursor?[Query.cursorAfter(id.parse(query.cursor))]:[])]);
        return res.json({...rows,rows:rows.rows.map(r=>pick(r,['$id','name','phone','address','city','township','village','latitude','longitude','openingHours','description','logoId']))});
      }
      if(endpointPath==='/public/products'){
        const shop=await get('shops',id.parse(query.shopId));assert(shop.status==='verified','Shop is not available',404);
        const rows=await list('products',[Query.equal('shopId',shop.$id),Query.equal('available',true),Query.limit(25),...(query.cursor?[Query.cursorAfter(id.parse(query.cursor))]:[])]);
        return res.json({...rows,rows:rows.rows.map(cleanRecord)});
      }
      if(parts[1]==='files'&&parts[2]){
        const file=await get('file_records',id.parse(parts[2]));let allowed=false;
        if(file.kind==='product-images'){
          const products=await collect('products',[Query.equal('available',true)]);
          for(const product of products.filter(p=>(p.imageIds??[]).includes(file.$id))){const shop=await get('shops',product.shopId);if(shop.status==='verified')allowed=true;}
          if(!allowed){const shops=await collect('shops',[Query.equal('status','verified')]);allowed=shops.some(s=>s.logoId===file.$id);}
        }
        if(file.kind==='agricultural-documents'){const docs=await collect('knowledge_documents',[Query.equal('status','published')]);allowed=docs.some(d=>d.fileId===file.$id);}
        assert(allowed,'File is not publicly available',404);
        const bytes=await storage.getFileDownload({bucketId:BUCKET,fileId:file.$id});return res.json({name:file.name,mime:file.mime,content:Buffer.from(bytes).toString('base64')});
      }
      if(endpointPath==='/public/diseases'){
        return res.json(await list('disease_knowledge',[Query.equal('status','published'),Query.orderAsc('$id'),Query.limit(50),...(query.cursor?[Query.cursorAfter(id.parse(query.cursor))]:[])]));
      }
      if(endpointPath==='/public/reports'&&method==='POST'){
        await limit('reports:global',20,3600);
        const input=z.object({township:text.max(120),city:text.max(120),village:z.string().max(120).optional(),latitude:z.number().min(-90).max(90).optional(),longitude:z.number().min(-180).max(180).optional(),cropType:text.max(120),aiDiseasePrediction:z.string().max(255).optional(),aiConfidence:z.number().min(0).max(1).optional(),aiModelVersion:z.string().max(120).optional(),images:z.array(z.object({name:z.string(),content:z.string()})).min(1).max(3)}).strict().parse(body);
        const reportId=ID.unique(),trackingToken=randomBytes(32).toString('hex'),files=[];
        try{
          for(const image of input.images)files.push(await saveFile(image,'crop-report-images','anonymous',reportId));
          const {images,...fields}=input;void images;
          const data=searchData({...fields,reportId,imageIds:files.map(f=>f.id),status:input.aiDiseasePrediction?'ai_processed':'submitted',submittedAt:new Date().toISOString(),trackingHash:hash(trackingToken)});
          await transaction(async tx=>{await create('crop_reports',data,reportId,[],tx);await audit(null,'submit','crop_reports',reportId,tx);});
          return res.json({reportId,trackingToken},201);
        }catch(e){for(const f of files){await storage.deleteFile({bucketId:BUCKET,fileId:f.id});await remove('file_records',f.id);}throw e;}
      }
      if((endpointPath==='/public/orders'||farmerOrder)&&method==='POST'){
        await limit('orders:global',30,3600);
        const input=z.object({shopId:id,customerName:text.max(160),phone:farmerOrder?z.string().max(64):text.max(40),township:text.max(120),address:z.string().max(1000).optional(),deliveryMethod:z.enum(['pickup','delivery']),notes:z.string().max(2000).optional(),idempotencyKey:z.string().min(16).max(64),items:z.array(z.object({productId:id,quantity:z.number().int().min(1).max(1000)}).strict()).min(1).max(30)}).strict().parse(body);
        assert(new Set(input.items.map(i=>i.productId)).size===input.items.length,'Duplicate products are not allowed');
        const shop=await get('shops',input.shopId);assert(shop.status==='verified','Shop is not accepting orders');
        const orderId=ID.unique(),trackingToken=randomBytes(32).toString('hex');
        await transaction(async tx=>{
          let total=0;const items=[];
          for(const item of input.items){const product=await get('products',item.productId,tx);assert(product.shopId===shop.$id&&product.available,'Product is unavailable');assert(product.stock>=item.quantity,'Insufficient stock',409);total+=product.price*item.quantity;await db.decrementRowColumn({...base('products'),rowId:product.$id,column:'stock',value:item.quantity,min:0,transactionId:tx});items.push({...item,shopId:shop.$id,orderId,productName:product.name,unitPrice:product.price});await create('inventory_transactions',{shopId:shop.$id,productId:product.$id,quantity:-item.quantity,reason:'Order reservation',actorId:'anonymous',orderId},ID.unique(),[readIdentity('shop_owner',shop.ownerId)],tx);}
          const {items:ignored,...fields}=input;void ignored;
          await create('orders',searchData({...fields,idempotencyKey:hash(`${input.shopId}:${input.idempotencyKey}`),reference:orderId,trackingHash:hash(trackingToken),total,status:'pending'}),orderId,[readIdentity('shop_owner',shop.ownerId)],tx);
          for(const item of items)await create('order_items',item,ID.unique(),[readIdentity('shop_owner',shop.ownerId)],tx);
          await create('notifications',{userId:shop.ownerId,title:'New order',message:orderId,href:'/shop/orders',read:false},ID.unique(),[readIdentity('shop_owner',shop.ownerId)],tx);
          if(farmerContext)await create('shop_orders',{...farmerContext.projection,portal_order_id:orderId},hash(farmerContext.projection.order_id).slice(0,36),[],tx);
          await audit(null,'submit','orders',orderId,tx);
        });return res.json(farmerContext?{...farmerContext.projection,portal_order_id:orderId}:{orderId,reference:orderId,trackingToken},201);
      }
      if(endpointPath==='/public/track'&&method==='POST'){
        const {type,reference,trackingToken}=z.object({type:z.enum(['orders','crop_reports']),reference:id,trackingToken:z.string().length(64)}).strict().parse(body);
        await limit(`track:${reference}`,20,60);const row=await get(type,reference);const incoming=Buffer.from(hash(trackingToken)),expected=Buffer.from(row.trackingHash);assert(incoming.length===expected.length&&timingSafeEqual(incoming,expected),'Reference or tracking token is invalid',404);
        return res.json(pick(row,['$id','status','reference','submittedAt','officerComments','rejectionReason','total','$updatedAt']));
      }
      if(endpointPath==='/public/knowledge/manifest'){
        const publication=await get('knowledge_sync_state','published');
        const disease=await list('disease_knowledge',[Query.orderDesc('$updatedAt'),Query.limit(1)]);
        return res.json({version:String(publication.version),diseaseVersion:disease.rows[0]?.$updatedAt??null,embeddingModel:MODEL,onnxModel:'Xenova/multilingual-e5-small',dimensions:DIMENSIONS,modelSha256:'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',tokenizerSha256:'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',tokenizerConfigSha256:'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b',precision:'int8',pooling:'mean',normalize:true,queryPrefix:'query: ',passagePrefix:'passage: ',maxTokens:512,vectorBackend:schema.vectorBackend});
      }
      if(endpointPath==='/public/knowledge/changes'){
        const after=z.coerce.number().int().min(0).max(2147483647).parse(query.after??0),until=z.coerce.number().int().min(after).max(2147483647).parse(query.until??2147483647);
        const events=await list('knowledge_versions',[Query.greaterThan('syncVersion',after),Query.lessThanEqual('syncVersion',until),Query.orderAsc('syncVersion'),Query.limit(50)]);
        return res.json({rows:events.rows.map(e=>({...pick(e,['$id','documentId','documentVersion','runId','action','publishedAt']),version:String(e.syncVersion)})),next:String(events.rows.at(-1)?.syncVersion??after),hasMore:events.rows.length===50});
      }
      if(parts[1]==='knowledge'&&parts[2]==='documents'&&parts[3]){
        const document=await get('knowledge_documents',id.parse(parts[3]));assert(document.status==='published','Knowledge is not published',404);
        const chunks=await list('knowledge_chunks',[Query.equal('documentId',document.$id),Query.equal('runId',document.processingRunId),Query.orderAsc('position'),Query.limit(50),...(query.cursor?[Query.cursorAfter(id.parse(query.cursor))]:[])]);
        return res.json({document:pick(document,['$id','title','description','category','cropType','language','source','author','version','fileId','embeddingModel','embeddingDimensions','contentHash','processingRunId']),chunks:chunks.rows,next:chunks.rows.length===50?chunks.rows.at(-1).$id:null});
      }
      fail('Unknown public endpoint',404);
    }
    requireStaff();
    if(endpointPath==='/produce-listings'){
      assert(profile.role==='shop_owner');
      assert(method==='GET','Farmer posts are read-only',405);
      return res.json(await listProduce(db,DB,profile,query.page));
    }
    if(endpointPath==='/me')return res.json({user:{id:user.$id,name:user.name,email:user.email},profile});
    if(endpointPath==='/profile'&&method==='PATCH'){
      const {currentPassword,...input}=z.object({name:text.max(128),email:z.string().trim().toLowerCase().pipe(z.email()).optional(),phone:z.string().trim().max(40).optional(),currentPassword:z.string().max(256).optional()}).strict().parse(body);
      const data={...input,email:input.email??user.email};
      const emailChanged=data.email!==user.email.toLowerCase(),nameChanged=data.name!==user.name;
      assert(!emailChanged||currentPassword?.length>=8,'Enter your current password to change your email address.',422);
      const account=new Account(sessionClient);
      let changedEmail=false,changedName=false,updated;
      try{
        await transaction(async tx=>{
          const searchText=Object.entries({...profile,...data}).filter(([key,value])=>!key.startsWith('$')&&key!=='searchText'&&typeof value==='string').map(([,value])=>value).join(' ').slice(0,2048);
          updated=await update('staff_profiles',profile.$id,{...data,searchText},tx);
          await audit(profile,'update','staff_profiles',profile.$id,tx);
          if(emailChanged){
            try{await account.updateEmail({email:data.email,password:currentPassword});}
            catch(e){if(e.code===401)fail('The current password is incorrect.',422);throw e;}
            changedEmail=true;
          }
          if(nameChanged){await account.updateName({name:data.name});changedName=true;}
        });
      }catch(e){
        // Auth accounts and database transactions are separate Appwrite services.
        // Restore auth if the database cannot commit, keeping sign-in and profile aligned.
        if(changedName)await users.updateName({userId:user.$id,name:user.name});
        if(changedEmail){await users.updateEmail({userId:user.$id,email:user.email});await users.updateEmailVerification({userId:user.$id,emailVerification:user.emailVerification});}
        throw e;
      }
      return res.json({ok:true,profile:updated});
    }
    const DEFAULT_PASSWORD='password123';
    if(endpointPath==='/staff'&&method==='POST'){
      requireAdmin();const input=z.object({email:z.email(),name:text.max(128),role:roleSchema,townships:z.array(text.max(120)).max(50).default([]),region:z.string().max(120).default(''),responsibilities:z.string().max(2000).optional(),password:z.string().min(8).max(256).optional()}).strict().parse(body);
      assert(profile.role==='super_admin'||['agriculture_officer','shop_owner'].includes(input.role),'Only super administrators can create department administrators');
      if(profile.role!=='super_admin'&&input.role!=='shop_owner')fail('Department administrators can only create shop owner accounts',403);
      const password=input.password||DEFAULT_PASSWORD;
      const u=await users.create({userId:ID.unique(),email:input.email,name:input.name,password});
      try{await users.updateLabels({userId:u.$id,labels:[labelFor(input.role),identityLabel(input.role,u.$id)]});const {responsibilities,password:pw,...fields}=input;const data=searchData({...fields,userId:u.$id,active:true,status:'active'});await transaction(async tx=>{await create('staff_profiles',data,u.$id,[Permission.read(Role.user(u.$id))],tx);await syncOfficerAssignments(data,responsibilities,tx);await audit(profile,'create','staff_profiles',u.$id,tx);});}catch(e){await users.updateStatus({userId:u.$id,status:false});throw e;}
      return res.json({id:u.$id,defaultPassword:password===DEFAULT_PASSWORD?DEFAULT_PASSWORD:null},201);
    }
    if(parts[0]==='staff'&&parts[1]&&method==='PATCH'){
      requireAdmin();const target=await get('staff_profiles',id.parse(parts[1]));assert(target.userId!==profile.userId,'Use profile settings for your own account');
      if(profile.role!=='super_admin'&&target.role!=='shop_owner')fail('Department administrators can only manage shop owner accounts',403);
      const data=z.object({name:text.max(128).optional(),email:z.email().optional(),active:z.boolean().optional(),townships:z.array(text.max(120)).max(50).optional(),region:z.string().max(120).optional(),responsibilities:z.string().max(2000).optional(),role:roleSchema.optional()}).strict().parse(body);
      if(data.role)assert(profile.role==='super_admin','Only super administrators can change roles');
      if(data.name!==undefined&&data.name!==target.name)await users.updateName({userId:target.userId,name:data.name});
      if(data.email!==undefined&&data.email!==target.email)await users.updateEmail({userId:target.userId,email:data.email});
      if(data.active!==undefined)await users.updateStatus({userId:target.userId,status:data.active});
      const changingRole=data.role&&data.role!==target.role;
      if(changingRole){await users.updateStatus({userId:target.userId,status:false});await users.updateLabels({userId:target.userId,labels:[labelFor(data.role),identityLabel(data.role,target.userId)]});}
      const {responsibilities,...fields}=data;
      await transaction(async tx=>{await update('staff_profiles',target.$id,{...fields,searchText:Object.entries({...target,...fields}).filter(([key,value])=>!key.startsWith('$')&&key!=='searchText'&&typeof value==='string').map(([,value])=>value).join(' ').slice(0,2048),...(data.active!==undefined?{status:data.active?'active':'suspended'}:{})},tx);if(data.townships||data.region!==undefined||data.responsibilities!==undefined||data.role)await syncOfficerAssignments({...target,...fields},responsibilities,tx);await audit(profile,'update','staff_profiles',target.$id,tx);});if(changingRole)await users.updateStatus({userId:target.userId,status:data.active??target.active});return res.json({ok:true});
    }
    if(parts[0]==='staff'&&parts[1]&&parts[2]==='reset-password'&&method==='PATCH'){
      requireAdmin();const target=await get('staff_profiles',id.parse(parts[1]));assert(target.userId!==profile.userId,'Use profile settings for your own account');
      if(profile.role!=='super_admin'&&target.role!=='shop_owner')fail('Department administrators can only reset shop owner accounts',403);
      await users.createRecovery({email:target.email,url:`${schema.endpoint}/v1/reset-password`});
      await audit(profile,'reset_password','staff_profiles',target.$id);return res.json({ok:true,message:'Password reset email sent. Ask the user to set a new password (default is password123 for new accounts).'});
    }
    if(parts[0]==='staff'&&parts[1]&&method==='DELETE'){
      requireAdmin();const target=await get('staff_profiles',id.parse(parts[1]));assert(target.userId!==profile.userId,'You cannot delete your own account');
      assert(profile.role==='super_admin','Only super administrators can delete accounts');
      await users.delete({userId:target.userId});await remove('staff_profiles',target.$id);await audit(profile,'delete','staff_profiles',target.$id);return res.json({ok:true});
    }
    if(parts[0]==='files'){
      if(method==='POST'){
        const {kind,file}=z.object({kind:z.string(),file:z.object({name:z.string(),content:z.string()})}).strict().parse(body);
        assert(profile.role==='shop_owner'?['product-images','shop-verification-documents'].includes(kind):['agricultural-documents','department-resources',...(isAdmin(profile)?['product-images']:[])].includes(kind));
        const saved=await saveFile(file,kind,profile.userId);await audit(profile,'upload','file_records',saved.id);return res.json(saved,201);
      }
      const file=await get('file_records',id.parse(parts[1]));
      const ownedCategory=profile.role==='shop_owner'?['product-images','shop-verification-documents'].includes(file.kind):isDepartment(profile)&&['agricultural-documents','department-resources'].includes(file.kind);
      let allowed=isAdmin(profile)||(file.ownerId===profile.userId&&ownedCategory);
      if(file.kind==='crop-report-images'&&file.entityId){const report=await get('crop_reports',file.entityId);allowed=canRead(profile,'crop_reports',report);}
      if(file.kind==='agricultural-documents'&&isDepartment(profile))allowed=true;
      if(!allowed&&file.kind==='product-images'&&profile.role==='shop_owner'&&profile.shopId){const products=await collect('products',[Query.equal('shopId',profile.shopId)]);allowed=products.some(product=>(product.imageIds??[]).includes(file.$id));}
      assert(allowed);
      if(method==='DELETE'){
        // Referenced files must be detached first so reports and knowledge never point at deleted files.
        assert(!file.entityId,'Detach this file from its record before deleting it');
        for(const [table,column] of [['knowledge_documents','fileId'],['products','imageIds'],['shops','logoId'],['shops','verificationFileIds']]){
          const refs=await collect(table);assert(!refs.some(r=>Array.isArray(r[column])?r[column].includes(file.$id):r[column]===file.$id),'File is still referenced by a record',409);
        }
        await storage.deleteFile({bucketId:BUCKET,fileId:file.$id});await remove('file_records',file.$id);await audit(profile,'delete','file_records',file.$id);return res.json({ok:true});
      }
      const bytes=await storage.getFileDownload({bucketId:BUCKET,fileId:file.$id});return res.json({name:file.name,mime:file.mime,content:Buffer.from(bytes).toString('base64')});
    }
    if(parts[0]==='reports'&&parts[1]&&method==='PATCH'){
      requireDepartment();const report=await readable('crop_reports',parts[1]);
      const input=z.object({status:z.enum(reportStates).optional(),assignedOfficerId:id.optional(),officerComments:z.string().max(4000).optional()}).strict().parse(body);
      if(input.status==='confirmed')assert(isDepartment(profile),'Only department staff can verify a diagnosis');
      let officer;if(input.assignedOfficerId){assert(isAdmin(profile),'Only administrators can assign officers');officer=await get('staff_profiles',input.assignedOfficerId);assert(officer.active&&officer.role==='agriculture_officer'&&(officer.townships??[]).includes(report.township),'Assign an active officer responsible for this township');}
      const permissions=officer?[readIdentity(officer.role,officer.userId)]:report.$permissions;
      await transaction(async tx=>{await update('crop_reports',report.$id,input,tx,permissions);if(officer)await create('report_assignments',{reportId:report.$id,officerId:officer.userId,assignedBy:profile.userId,assignedAt:new Date().toISOString()},ID.unique(),[],tx);await audit(profile,'review','crop_reports',report.$id,tx);});return res.json({ok:true});
    }
    if(parts[0]==='reports'&&parts[1]&&parts[2]==='comments'){
      requireDepartment();const report=await readable('crop_reports',parts[1]);
      if(method==='GET')return res.json(await list('report_comments',[Query.equal('reportId',report.$id),Query.orderDesc('$createdAt'),Query.limit(50)]));
      const {comment}=z.object({comment:text.max(6000)}).strict().parse(body);const result=await transaction(async tx=>{const row=await create('report_comments',{reportId:report.$id,authorId:profile.userId,comment},ID.unique(),report.$permissions,tx);await audit(profile,'comment','crop_reports',report.$id,tx);return row;});return res.json(result,201);
    }
    if(parts[0]==='inventory'&&method==='POST'){
      const input=z.object({productId:id,quantity:z.number().int().min(-1000000).max(1000000).refine(n=>n!==0),reason:text.max(1000)}).strict().parse(body);
      const product=await readable('products',input.productId);assert(isAdmin(profile)||profile.role==='shop_owner');
      const result=await transaction(async tx=>{if(input.quantity<0)await db.decrementRowColumn({...base('products'),rowId:product.$id,column:'stock',value:-input.quantity,min:0,transactionId:tx});else await db.incrementRowColumn({...base('products'),rowId:product.$id,column:'stock',value:input.quantity,transactionId:tx});const row=await create('inventory_transactions',{...input,shopId:product.shopId,actorId:profile.userId},ID.unique(),product.$permissions,tx);await audit(profile,'adjust','products',product.$id,tx);return row;});return res.json(result,201);
    }
    if(parts[0]==='shop-orders'&&parts[1]&&method==='PATCH'){
      const order=await readable('shop_orders',parts[1]);
      assert(isAdmin(profile)||profile.role==='shop_owner');
      const input=z.object({status:z.enum(['confirmed','rejected'])}).strict().parse(body);
      assert(order.status==='pending'||order.status==='submitted','Only pending orders can be confirmed or rejected',409);
      await transaction(async tx=>{
        const current=await get('shop_orders',order.$id,tx);
        assert(current.status===order.status,'The order changed; refresh and retry',409);
        await update('shop_orders',order.$id,input,tx);
        await audit(profile,input.status,'shop_orders',order.$id,tx);
      });
      return res.json({ok:true,status:input.status});
    }
    if(parts[0]==='orders'&&parts[1]&&method==='PATCH'){
      const order=await readable('orders',parts[1]);assert(isAdmin(profile)||profile.role==='shop_owner');
      const input=z.object({status:z.enum(Object.keys(orderTransitions)),rejectionReason:z.string().max(1000).optional()}).strict().parse(body);
      assert(orderTransitions[order.status]?.includes(input.status),'Invalid order status transition',409);if(input.status==='rejected')assert(input.rejectionReason?.trim(),'A rejection reason is required');
      await transaction(async tx=>{const current=await get('orders',order.$id,tx);assert(current.status===order.status,'The order changed; refresh and retry',409);await update('orders',order.$id,input,tx);
        if(['rejected','cancelled'].includes(input.status)){const items=await list('order_items',[Query.equal('orderId',order.$id),Query.limit(100)],tx);for(const item of items.rows){await db.incrementRowColumn({...base('products'),rowId:item.productId,column:'stock',value:item.quantity,transactionId:tx});await create('inventory_transactions',{shopId:order.shopId,productId:item.productId,quantity:item.quantity,reason:`Order ${input.status}`,actorId:profile.userId,orderId:order.$id},ID.unique(),order.$permissions,tx);}}
        await audit(profile,input.status,'orders',order.$id,tx);
      });return res.json({ok:true});
    }
    if(parts[0]==='knowledge'&&parts[1]){
      requireDepartment();const doc=await get('knowledge_documents',id.parse(parts[1]));
      if(parts[2]==='ingestion'&&method==='POST'){
        requireAdmin();
        if(body.action==='start'){
          const runId=ID.unique();
          await transaction(async tx=>{const current=await get('knowledge_documents',doc.$id,tx);assert(['draft','failed','rejected','review'].includes(current.status)||(current.status==='processing'&&Date.now()-new Date(current.$updatedAt).getTime()>600000),'Document is already processing or is not editable',409);await update('knowledge_documents',doc.$id,{status:'processing',processingRunId:runId,processingLog:'Extracting source document in the ingestion runtime.'},tx);await audit(profile,'process','knowledge_documents',doc.$id,tx);});
          return res.json({document:{...doc,status:'draft'},runId});
        }
        assert(doc.status==='processing'&&doc.processingRunId===body.runId,'The ingestion run is no longer active',409);
        if(body.action==='chunk'){
          const chunk=validators.get('knowledge_chunks').parse(body.data);
          assert(chunk.documentId===doc.$id&&chunk.documentVersion===doc.version&&chunk.runId===doc.processingRunId,'Chunk does not match its document');
          assert(chunk.embeddingModel===MODEL&&chunk.embeddingDimensions===DIMENSIONS&&chunk.embedding.length===DIMENSIONS,'Embedding model mismatch');
          assert(Math.abs(Math.hypot(...chunk.embedding)-1)<.001,'Embedding must be normalized');
          assert(chunk.position>=0&&chunk.position<180,'Invalid chunk position');
          const saved=await create('knowledge_chunks',{...chunk,status:'review'},`${body.runId}_${chunk.position}`);
          return res.json({id:saved.$id},201);
        }
        if(body.action==='update'){
          const data=z.object({status:z.enum(['processing','failed','review']).optional(),processingRunId:id.optional(),processingLog:z.string().max(10000).optional(),content:z.string().max(100000).optional(),chunkCount:z.number().int().min(1).max(180).optional(),embeddingModel:z.literal(MODEL).optional(),embeddingDimensions:z.literal(DIMENSIONS).optional(),contentHash:z.string().length(64).optional()}).strict().parse(body.data);
          if(data.processingRunId)assert(data.processingRunId===body.runId,'Run mismatch');
          if(data.status==='review'){const chunks=await collect('knowledge_chunks',[Query.equal('documentId',doc.$id),Query.equal('runId',body.runId)]);assert(chunks.length===data.chunkCount&&chunks.length>0,'Chunk count does not match the completed pipeline');}
          return res.json(await update('knowledge_documents',doc.$id,data));
        }
        fail('Unknown ingestion action',400);
      }
      if(parts[2]==='review'&&method==='POST'){
        requireAdmin();const input=z.object({action:z.enum(['approve','reject','publish','archive','revise']),reason:z.string().max(2000).optional()}).strict().parse(body);
        let status;let version=doc.version;
        if(input.action==='approve'){assert(doc.status==='review'&&doc.chunkCount>0,'Document must finish processing before approval');status='approved';}
        if(input.action==='publish'){assert(doc.status==='approved','Only approved documents can be published');status='published';}
        if(input.action==='reject'){assert(['review','approved'].includes(doc.status));assert(input.reason?.trim(),'A rejection reason is required');status='rejected';}
        if(input.action==='archive'){assert(doc.status==='published','Only published documents can be archived');status='archived';}
        if(input.action==='revise'){assert(['archived','rejected','failed'].includes(doc.status),'Archive a publication before revising it');status='draft';version++;}
        await transaction(async tx=>{const current=await get('knowledge_documents',doc.$id,tx);assert(current.status===doc.status&&current.processingRunId===doc.processingRunId,'Document changed; refresh and retry',409);await update('knowledge_documents',doc.$id,{status,version,reviewedBy:profile.userId,...(input.reason?{rejectionReason:input.reason}:{})},tx);if(['publish','archive'].includes(input.action)){const sync=await get('knowledge_sync_state','published',tx);assert(sync.version<2147483647,'Publication version capacity exceeded',409);await db.incrementRowColumn({...base('knowledge_sync_state'),rowId:'published',column:'version',value:1,max:2147483647,transactionId:tx});await create('knowledge_versions',{syncVersion:sync.version+1,documentId:doc.$id,documentVersion:doc.version,runId:doc.processingRunId,action:input.action,actorId:profile.userId,publishedAt:new Date().toISOString(),snapshot:JSON.stringify(pick(doc,['title','version','source','contentHash','processingRunId']))},ID.unique(),[],tx);}await audit(profile,input.action,'knowledge_documents',doc.$id,tx);});return res.json({ok:true,status,version});
      }
      fail('Unknown knowledge operation',404);
    }
    if(parts[0]==='data'&&parts[1]){
      const table=parts[1];const scoped=scope(table);const rowId=parts[2];
      if(table==='disease_detections'){
        assert(method==='GET','Detection records are read-only',405);
        if(rowId)return res.json(detectionRecord(await get(table,id.parse(rowId))));
        let rows=(await collect(table,scoped)).map(detectionRecord).sort((a,b)=>String(b.$createdAt).localeCompare(String(a.$createdAt)));
        if(query.search){const term=String(query.search).slice(0,200).toLowerCase();rows=rows.filter(row=>Object.values(row).some(value=>String(value??'').toLowerCase().includes(term)));}
        if(query.status)rows=rows.filter(row=>row.status===query.status);
        const page=z.coerce.number().int().min(1).max(10000).parse(query.page??1);
        return res.json({total:rows.length,rows:rows.slice((page-1)*20,page*20)});
      }
      if(method==='GET'){
        if(table==='orders'){
          let rows=await visibleShopOrders();
          if(rowId){const row=rows.find(row=>row.$id===rowId);assert(row,'Order not found',404);return res.json(row);}
          if(query.status)rows=rows.filter(row=>row.status===String(query.status));
          if(query.search){const term=String(query.search).toLowerCase();rows=rows.filter(row=>Object.values(row).some(value=>String(value??'').toLowerCase().includes(term)));}
          const page=z.coerce.number().int().min(1).max(10000).parse(query.page??1),start=(page-1)*20;
          return res.json({rows:rows.slice(start,start+20),total:rows.length});
        }
        if(rowId)return res.json(cleanRecord(await readable(table,rowId)));
        const page=z.coerce.number().int().min(1).max(10000).parse(query.page??1);const queries=[...scoped,Query.orderDesc('$createdAt'),Query.limit(20),Query.offset((page-1)*20)];
        if(query.search)queries.push(Query.search('searchText',String(query.search).slice(0,200)));
        if(query.status)queries.push(Query.equal('status',String(query.status).slice(0,40)));
        if(table==='knowledge_documents'&&query.category)queries.push(Query.equal('category',String(query.category).slice(0,120)));
        if(query.parent){const key={order_items:'orderId',knowledge_chunks:'documentId',inventory_transactions:'productId',officer_assignments:'officerId',audit_logs:'actorId'}[table];assert(key,'Parent filter unsupported');queries.push(Query.equal(key,id.parse(query.parent)));}
        const result=await list(table,queries);return res.json({...result,rows:result.rows.map(cleanRecord)});
      }
      const blocked=['staff_profiles','audit_logs','notifications','inventory_transactions','orders','order_items','crop_reports','report_comments','report_assignments','knowledge_chunks','knowledge_versions','rate_limits','file_records','farmer_profiles','observations','agro_shops','shop_medications','shop_orders'];assert(!blocked.includes(table),'Use the dedicated workflow for this resource');
      if(['products','categories','shops'].includes(table))assert(isAdmin(profile)||profile.role==='shop_owner');else requireAdmin();
      let old;if(rowId)old=await readable(table,rowId);let categoryToCreate;
      if(method==='DELETE'){
        const deletable=['products','categories','announcements','agricultural_locations','knowledge_documents','disease_knowledge'];assert(deletable.includes(table),'Archive this resource instead of deleting it');
        if(table==='knowledge_documents')assert(old.status!='published','Cannot delete published knowledge; archive it instead');
        if(table==='categories'){const referenced=await list('products',[Query.equal('categoryId',old.$id),Query.limit(1)]);assert(!referenced.total,'Category is in use by products',409);}
        if(table==='products'){const pending=await collect('orders',[Query.equal('shopId',old.shopId)]);const active=new Set(pending.filter(o=>!['completed','cancelled','rejected'].includes(o.status)).map(o=>o.$id));const items=await collect('order_items',[Query.equal('shopId',old.shopId)]);assert(!items.some(i=>i.productId===old.$id&&active.has(i.orderId)),'Product has active orders; mark it unavailable instead',409);}
        if(table==='knowledge_documents'){
          // A document may have up to 180 chunks, which exceeds the useful
          // operation count for a single Appwrite transaction. Delete in
          // retryable batches before removing the parent document.
          const chunks=await collect('knowledge_chunks',[Query.equal('documentId',old.$id)]);
          for(const chunk of chunks)await remove('knowledge_chunks',chunk.$id);
        }
        await transaction(async tx=>{await remove(table,old.$id,tx);await audit(profile,'delete',table,old.$id,tx);});return res.json({ok:true});
      }
      let data={...body};let productShop;let initialStock=0;let stockTarget;let stockExpected;
      if(table==='shops'){
        const allowed=[...shopWritable,...(isAdmin(profile)?['status']:[])];assert(Object.keys(data).every(k=>allowed.includes(k)),'Unsupported shop field');
        if(!old){assert(profile.role==='shop_owner','Create shop profiles as their designated shop owner');assert(!profile.shopId,'Account already owns a shop');data.ownerId=profile.userId;data.status='pending';}
        if(data.status)assert(isAdmin(profile)||!old,'Only administrators verify shops');
        if(data.status)z.enum(['pending','verified','rejected','suspended']).parse(data.status);
      }
      if(table==='products'){
        const allowed=[...productWritable,...(!old?['initialStock']:['expectedStock']),...(isAdmin(profile)&&!old?['shopId']:[])];assert(Object.keys(data).every(k=>allowed.includes(k)),'Unsupported product field');
        const shopId=resolveProductShop(profile,old,data.shopId);
        productShop=await readable('shops',id.parse(shopId));
        if(!old){
          assert(productShop.status==='verified','Only verified shops can create products');
          if(data.stock!==undefined&&data.initialStock!==undefined)assert(data.stock===data.initialStock,'Supply only one stock quantity',422);
          initialStock=z.number().int().min(0).max(1000000).parse(data.stock??data.initialStock??0);
          delete data.initialStock;data.shopId=shopId;data.stock=initialStock;data.status='active';
        }else{
          if(data.stock!==undefined)stockTarget=z.number().int().min(0).max(1000000).parse(data.stock);
          if(data.expectedStock!==undefined)stockExpected=z.number().int().min(0).max(1000000).parse(data.expectedStock);
          delete data.expectedStock;
        }
        data.approvalStatus='approved';
        if(data.categoryId){const category=await get('categories',id.parse(data.categoryId));assert(category.shopId===shopId,'Category belongs to another shop');data.category=category.name;}
        else if(typeof data.category==='string'&&data.category.trim()){
          const categoryName=data.category.trim();
          const normalized=categoryName.toLocaleLowerCase();
          const categories=await collect('categories',[Query.equal('shopId',shopId)]);
          const existing=categories.find(category=>category.name.trim().toLocaleLowerCase()===normalized);
          if(existing){data.categoryId=existing.$id;data.category=existing.name;}
          else{categoryToCreate={shopId,name:categoryName,description:''};data.category=categoryName;}
        }
      }
      if(table==='categories'){
        assert(Object.keys(data).every(k=>['name','description'].includes(k)),'Unsupported category field');if(!old){assert(profile.shopId,'Create a shop profile first');data.shopId=profile.shopId;}
      }
      if(table==='knowledge_documents'){
        assert(Object.keys(data).every(k=>knowledgeWritable.includes(k)),'Use the review workflow to change publication status');assert(!old||!['published'].includes(old.status),'Only non-published knowledge can be edited');
        assert(data.fileId||old?.fileId,'Upload an Excel (.xlsx) source document');
        if(!old){data.status='draft';data.version=1;}
        if(data.language)assert(['my','en'].includes(data.language),'Supported languages are my and en');
      }
      if(table==='announcements'){if(!old)data.authorId=profile.userId;assert(['draft','published','archived'].includes(data.status??old?.status??'draft'),'Invalid announcement status');data.status??='draft';}
      if(table==='disease_knowledge')data.status??=old?.status??'draft';
      await validateLinkedFiles(table,data,old);
      data={...data,searchText:Object.entries({...old,...data}).filter(([key,value])=>!key.startsWith('$')&&key!=='searchText'&&!(table==='products'&&['batchNumber','lowStockThreshold','registrationNumber','expiryDate'].includes(key))&&typeof value==='string').map(([,value])=>value).join(' ').slice(0,2048)};const validator=validators.get(table);data=(old?validator.partial():validator).parse(data);
      for(const key of ['price','stock'])if(key in data)assert(data[key]>=0,`${key} cannot be negative`);
      if('latitude'in data)assert(data.latitude>=-90&&data.latitude<=90);if('longitude'in data)assert(data.longitude>=-180&&data.longitude<=180);
      const result=await transaction(async tx=>{
        const permissions=table==='products'?[readIdentity('shop_owner',productShop.ownerId)]:[readIdentity(profile.role,profile.userId)];
        if(table==='products'&&categoryToCreate){const category=await create('categories',categoryToCreate,ID.unique(),[readIdentity('shop_owner',productShop.ownerId)],tx);data.categoryId=category.$id;}
        let saved;
        if(table==='products'&&old){
          const {stock:ignoredStock,...metadata}=data;void ignoredStock;
          if(stockTarget!==undefined){
            const current=await get('products',old.$id,tx);
            assert(stockExpected===undefined||current.stock===stockExpected||current.stock===stockTarget,'Stock changed while you were editing. Refresh and try again.',409);
            const difference=stockTarget-current.stock;
            if(difference!==0){
              if(difference>0)await db.incrementRowColumn({...base('products'),rowId:old.$id,column:'stock',value:difference,transactionId:tx});
              else await db.decrementRowColumn({...base('products'),rowId:old.$id,column:'stock',value:-difference,min:0,transactionId:tx});
              await create('inventory_transactions',{shopId:old.shopId,productId:old.$id,quantity:difference,reason:'Product stock updated',actorId:profile.userId},ID.unique(),permissions,tx);
            }
          }
          saved=await update(table,old.$id,metadata,tx);
        }else saved=old?await update(table,old.$id,data,tx):await create(table,data,ID.unique(),permissions,tx);
        if(table==='products'&&!old&&initialStock>0)await create('inventory_transactions',{shopId:saved.shopId,productId:saved.$id,quantity:initialStock,reason:'Initial product stock',actorId:profile.userId},ID.unique(),permissions,tx);
        if(table==='shops'&&!old)await update('staff_profiles',profile.$id,{shopId:saved.$id},tx);
        await audit(profile,old?'update':'create',table,saved.$id,tx);return saved;
      });return res.json(cleanRecord(result),old?200:201);
    }
    if(parts[0]==='dashboard'){
      const shop=parts[1]==='shop';assert(shop?profile.role==='shop_owner'||isAdmin(profile):isDepartment(profile));
      const reportTable=isAdmin(profile)?'disease_detections':'crop_reports';
      const rows={};const tables=shop?['products','categories','inventory_transactions']:[reportTable,'staff_profiles','shops','knowledge_documents','announcements'];
      for(const table of tables){try{rows[table]=await collect(table,scope(table));}catch(e){if(e.status===403&&profile.role==='agriculture_officer'){rows[table]=[];}else throw e;}}
      if(shop){const products=rows.products,orders=await visibleShopOrders();const completedOrders=orders.filter(o=>o.status==='completed'),confirmedOrders=orders.filter(o=>o.status==='confirmed'),salesOrders=orders.filter(o=>['confirmed','completed'].includes(o.status));const productsById=new Map(products.map(product=>[product.$id,product]));const popular=new Map();for(const order of salesOrders){const productId=order.item_id;if(!productId)continue;const product=productsById.get(productId);const previous=popular.get(productId);popular.set(productId,{$id:productId,$createdAt:order.$createdAt,$updatedAt:order.$updatedAt,name:product?.name||String(productId),quantitySold:(previous?.quantitySold||0)+Number(order.quantity||0),total:(previous?.total||0)+Number(order.total_mmk||order.total||0)});}return res.json({metrics:{products:products.length,categories:rows.categories.length,available:products.filter(p=>p.available&&p.stock>0).length,lowStock:products.filter(p=>p.stock>0&&p.stock<=10).length,outOfStock:products.filter(p=>p.stock===0).length,pendingOrders:orders.filter(o=>['pending','submitted'].includes(o.status)).length,completedOrders:completedOrders.length,confirmedOrders:confirmedOrders.length,monthlySales:salesOrders.filter(o=>String(o.$updatedAt).slice(0,7)===new Date().toISOString().slice(0,7)).reduce((s,o)=>s+Number(o.total||0),0)},products,categories:rows.categories.map(cleanRecord),orders:orders.map(cleanRecord),inventory:rows.inventory_transactions,popularProducts:[...popular.values()].sort((a,b)=>b.quantitySold-a.quantitySold).slice(0,5)});}
      const reports=reportTable==='disease_detections'?rows[reportTable].map(detectionRecord):rows[reportTable];return res.json({metrics:{reports:reports.length,healthyDetections:reports.filter(r=>r.isHealthy===true).length,diseasedDetections:reports.filter(r=>r.isHealthy===false).length,pending:reports.filter(r=>['submitted','ai_processed','pending_review','assigned'].includes(r.status)).length,confirmed:reports.filter(r=>r.status==='confirmed').length,investigating:reports.filter(r=>r.status==='under_investigation').length,officers:rows.staff_profiles.filter(p=>p.role==='agriculture_officer'&&p.active).length,shops:rows.shops.length,published:rows.knowledge_documents.filter(d=>d.status==='published').length,reviews:rows.knowledge_documents.filter(d=>d.status==='review').length},reports:reports.map(cleanRecord),knowledge:rows.knowledge_documents,announcements:rows.announcements});
    }
    fail('Unknown endpoint',404);
  }catch(e){
    const status=e instanceof z.ZodError?422:e.status||(e.code>=400&&e.code<500?e.code:500);
    if(status>=500)logError(`Request failed: ${e.type||e.name||'Error'}: ${e.message}`);
    const message=e instanceof z.ZodError?e.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '):status>=500?'The operation failed on the server. Please retry or contact your administrator.':e.message;
    return res.json({error:message},status);
  }
}
