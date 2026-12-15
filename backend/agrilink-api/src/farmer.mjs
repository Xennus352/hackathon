import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { assert, fail } from './policy.mjs';
const tokenSchema=z.string().regex(/^[a-zA-Z0-9._-]{1,36}\.[a-f0-9]{64}$/);
const location=z.object({region_id:z.string().max(64).optional(),town_id:z.string().max(64).optional(),location_source:z.enum(['gps','manual']).optional(),latitude:z.number().min(-90).max(90).optional(),longitude:z.number().min(-180).max(180).optional()}).strict();
const observation=z.object({local_id:z.string().min(1).max(128),crop_name:z.string().min(1).max(128),disease_code:z.string().max(128).optional(),disease_label:z.string().max(255).optional(),confidence:z.number().min(0).max(1).optional(),notes:z.string().max(2000).optional(),region_id:z.string().max(64).optional(),town_id:z.string().max(64).optional(),created_at:z.iso.datetime({offset:true})}).strict();
const publicProfile=p=>Object.fromEntries(Object.entries(p).filter(([key])=>!key.startsWith('$')&&!['owner_token_hash','recovery_code'].includes(key)));
const publicRow=r=>Object.fromEntries(Object.entries(r).filter(([key])=>!key.startsWith('$')&&!['recovery_code'].includes(key)));
export function farmerApi({get,list,create,update,remove,transaction,limit,hash,ID,Query}){
 const token=ownerId=>`${ownerId}.${randomBytes(32).toString('hex')}`;
 async function owner(value){const raw=tokenSchema.parse(value);await limit('farmer:token:'+hash(raw),120,60);let p;try{p=await get('farmer_profiles',raw.split('.')[0]);}catch(e){if(e.code===404)fail('Invalid farmer owner token',401);throw e;}const actual=Buffer.from(hash(raw)),expected=Buffer.from(p.owner_token_hash);assert(actual.length===expected.length&&timingSafeEqual(actual,expected),'Invalid farmer owner token',401);return p;}
 async function find(table,key,value){const page=await list(table,[Query.equal(key,value),Query.limit(1)]);return page.rows[0];}
 async function orderProjection(row){const result=publicRow(row);if(row.portal_order_id){const actual=await get('orders',row.portal_order_id);result.portal_status=actual.status;result.status=['pending','rejected','cancelled'].includes(actual.status)?'submitted':'confirmed';}return result;}
 async function handle(path,method,body,query,res){
  await limit('farmer:global',300,60);
  if(path==='/public/farmer/profiles'&&method==='POST'){
   await limit('farmer:create',20,3600);const fields=location.parse(body);if(fields.location_source==='gps')assert(fields.latitude!==undefined&&fields.longitude!==undefined,'GPS coordinates are required',422);
   for(let attempt=0;attempt<5;attempt++){const ownerId=ID.unique(),ownerToken=token(ownerId);const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const recoveryCode=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');try{const p=await create('farmer_profiles',{owner_user_id:ownerId,recovery_code:recoveryCode,owner_token_hash:hash(ownerToken),...fields,updated_at:new Date().toISOString()},ownerId,[]);return res.json({profile:publicProfile(p),owner_token:ownerToken,recovery_code:recoveryCode},201);}catch(e){if(e.code!==409)throw e;}}
   fail('Could not allocate a unique recovery code. Retry later.',503);
  }
  if(path==='/public/farmer/restore'&&method==='POST'){
   const input=z.object({recovery_code:z.string().trim().toUpperCase().regex(/^[A-HJ-NP-Z2-9]{6}$/)}).strict().parse(body);await limit('farmer:restore',20,3600);await limit('farmer:restore:'+hash(input.recovery_code),3,3600);const p=await find('farmer_profiles','recovery_code',input.recovery_code);assert(p,'Recovery code is invalid',404);const ownerToken=token(p.$id);await update('farmer_profiles',p.$id,{owner_token_hash:hash(ownerToken),updated_at:new Date().toISOString()});return res.json({profile:publicProfile(p),owner_token:ownerToken});
  }
  if(path==='/public/farmer/profile'&&method==='POST'){
   const input=z.object({owner_token:tokenSchema,location:location.optional()}).strict().parse(body);const p=await owner(input.owner_token);if(input.location){if(input.location.location_source==='gps')assert(input.location.latitude!==undefined&&input.location.longitude!==undefined,'GPS coordinates are required',422);return res.json({profile:publicProfile(await update('farmer_profiles',p.$id,{...input.location,updated_at:new Date().toISOString()}))});}return res.json({profile:publicProfile(p)});
  }
  if(path==='/public/farmer/observations/sync'&&method==='POST'){
   const input=z.object({owner_token:tokenSchema,observations:z.array(observation).min(1).max(30)}).strict().parse(body),p=await owner(input.owner_token);assert(new Set(input.observations.map(o=>o.local_id)).size===input.observations.length,'Duplicate local IDs in a batch',422);
   const rows=await transaction(async tx=>{const saved=[];for(const o of input.observations){const rowId=hash(p.owner_user_id+':'+o.local_id).slice(0,36),data={...o,owner_user_id:p.owner_user_id};let old;try{old=await get('observations',rowId,tx);}catch(e){if(e.code!==404)throw e;}saved.push(old?await update('observations',rowId,data,tx):await create('observations',data,rowId,[],tx));}return saved;});return res.json({rows:rows.map(publicRow)});
  }
  if(['/public/farmer/observations','/public/farmer/orders/list'].includes(path)&&method==='POST'){
   const input=z.object({owner_token:tokenSchema,cursor:z.string().max(36).optional()}).strict().parse(body),p=await owner(input.owner_token),table=path.endsWith('observations')?'observations':'shop_orders';const result=await list(table,[Query.equal('owner_user_id',p.owner_user_id),Query.orderAsc('$id'),Query.limit(50),...(input.cursor?[Query.cursorAfter(input.cursor)]:[])]);return res.json({rows:table==='observations'?result.rows.map(publicRow):await Promise.all(result.rows.map(orderProjection)),next:result.rows.length===50?result.rows.at(-1).$id:null});
  }
  if(path==='/public/farmer/observations/delete'&&method==='POST'){
   const input=z.object({owner_token:tokenSchema,local_id:z.string().min(1).max(128)}).strict().parse(body),p=await owner(input.owner_token);try{await remove('observations',hash(p.owner_user_id+':'+input.local_id).slice(0,36));}catch(e){if(e.code!==404)throw e;}return res.json({ok:true});
  }
  if(path==='/public/farmer/shops'&&method==='GET'){
   const filters=[Query.equal('is_verified',true),...['region_id','town_id'].filter(k=>query[k]).map(k=>Query.equal(k,z.string().max(64).parse(query[k])))];const result=await list('agro_shops',[...filters,Query.limit(25),...(query.cursor?[Query.cursorAfter(z.string().max(36).parse(query.cursor))]:[])]);return res.json({rows:result.rows.map(publicRow),next:result.rows.length===25?result.rows.at(-1).$id:null});
  }
  if(path==='/public/farmer/medications'&&method==='GET'){
   const shopId=z.string().min(1).max(128).parse(query.shop_id),shop=await find('agro_shops','shop_id',shopId);assert(shop?.is_verified,'Shop is not verified',404);const result=await list('shop_medications',[Query.equal('shop_id',shopId),...(query.disease_code?[Query.equal('disease_code',z.string().max(128).parse(query.disease_code))]:[]),Query.limit(25),...(query.cursor?[Query.cursorAfter(z.string().max(36).parse(query.cursor))]:[])]);return res.json({rows:result.rows.map(publicRow),next:result.rows.length===25?result.rows.at(-1).$id:null});
  }
  fail('Unknown farmer endpoint',404);
 }
 async function prepareOrder(body){
  const input=z.object({owner_token:tokenSchema,order_id:z.string().min(16).max(128),shop_id:z.string().min(1).max(36),item_id:z.string().min(1).max(36),quantity:z.number().int().min(1).max(1000).default(1),total_mmk:z.number().int().min(0).optional(),farmer_phone:z.string().max(64).optional(),created_at:z.iso.datetime({offset:true}),region_id:z.string().max(64).optional(),town_id:z.string().max(64).optional()}).strict().parse(body);
  const p=await owner(input.owner_token),existing=await find('shop_orders','order_id',input.order_id);if(existing){assert(existing.owner_user_id===p.owner_user_id,'Order reference is already used',409);return {existing:await orderProjection(existing)};}
  const shop=await find('agro_shops','shop_id',input.shop_id),med=await find('shop_medications','item_id',input.item_id);assert(shop?.is_verified&&med?.shop_id===input.shop_id&&med.in_stock,'Medication or shop is unavailable',409);
  const product=await get('products',input.item_id);assert(product.shopId===input.shop_id&&Number.isInteger(product.price),'Catalog must link to a portal product with integer MMK pricing',409);const total=product.price*input.quantity;assert(Number.isSafeInteger(total),'Order total exceeds the supported range',422);if(input.total_mmk!==undefined)assert(input.total_mmk===total,'Price changed. Refresh the catalog before confirming.',409);
  const {owner_token:ignored,total_mmk:ignoredTotal,...fields}=input;void ignored;void ignoredTotal;
  return {projection:{...fields,owner_user_id:p.owner_user_id,total_mmk:total,status:'submitted',region_id:input.region_id??p.region_id??'',town_id:input.town_id??p.town_id??''},input:{shopId:input.shop_id,customerName:'Farmer '+p.owner_user_id.slice(-6),phone:input.farmer_phone||'',township:input.town_id||p.town_id||'Unspecified',deliveryMethod:'pickup',idempotencyKey:hash(p.owner_user_id+':'+input.order_id),items:[{productId:input.item_id,quantity:input.quantity}]}};
 }
 return {handle,prepareOrder};
}
