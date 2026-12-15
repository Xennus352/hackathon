import { createHash } from 'node:crypto';
export const roles=['super_admin','department_admin','agriculture_officer','shop_owner'];
export const labelFor=role=>role.replaceAll('_','');
export const identityLabel=(role,userId)=>'r'+createHash('sha256').update(`${role}:${userId}`).digest('hex').slice(0,31);
export const isAdmin=p=>['super_admin','department_admin'].includes(p?.role);
export const isDepartment=p=>isAdmin(p)||p?.role==='agriculture_officer';
export function fail(message,status=400){throw Object.assign(new Error(message),{status});}
export function assert(condition,message='Forbidden',status=403){if(!condition)fail(message,status);}
export const reportStates=['submitted','ai_processed','pending_review','assigned','under_investigation','confirmed','rejected','resolved'];
export const orderTransitions={pending:['accepted','rejected','cancelled'],accepted:['processing','cancelled'],processing:['ready_for_pickup','out_for_delivery'],ready_for_pickup:['completed'],out_for_delivery:['completed'],completed:[],rejected:[],cancelled:[]};
export const shopTables=['products','categories','inventory_transactions','orders','order_items'];
export function canRead(p,table,row){
  if(!p?.active)return false;
  if(isAdmin(p))return table!=='rate_limits';
  if(table==='staff_profiles')return row.userId===p.userId;
  if(table==='notifications')return row.userId===p.userId;
  if(table==='shop_orders')return p.role==='shop_owner'&&Boolean(p.shopId)&&row.shop_id===p.shopId;
  if(p.role==='shop_owner')return table==='shops'?row.ownerId===p.userId:shopTables.includes(table)&&row.shopId===p.shopId;
  if(p.role==='agriculture_officer'){
    if(['knowledge_documents','knowledge_chunks','disease_knowledge','announcements','agricultural_locations'].includes(table))return true;
    if(table==='crop_reports'||table==='service_requests')return row.assignedOfficerId===p.userId||(p.townships??[]).includes(row.township);
    if(table==='officer_assignments')return row.officerId===p.userId;
  }
  return false;
}
/** Resolve immutable product ownership before any write or inventory mutation. */
export function resolveProductShop(profile, product, requestedShopId) {
  assert(profile?.active && (isAdmin(profile) || profile.role === 'shop_owner'));
  if (product) {
    assert(canRead(profile, 'products', product));
    assert(requestedShopId === undefined || requestedShopId === product.shopId, 'Products cannot be moved between shops');
    return product.shopId;
  }
  if (profile.role === 'shop_owner') {
    assert(profile.shopId, 'Create a shop profile first');
    assert(requestedShopId === undefined || requestedShopId === profile.shopId, 'Products must belong to your own shop');
    return profile.shopId;
  }
  assert(typeof requestedShopId === 'string' && requestedShopId.length > 0, 'Choose a shop for this product');
  return requestedShopId;
}
export function chunkText(text,size=700,overlap=100){
  const clean=text.normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
  const chars=Array.from(clean);const chunks=[];
  for(let start=0;start<chars.length;){let end=Math.min(start+size,chars.length);if(end<chars.length){const segment=chars.slice(start,end).join('');const boundary=Math.max(segment.lastIndexOf('။'),segment.lastIndexOf('\n'),segment.lastIndexOf('. '));if(boundary>size*.6)end=start+Array.from(segment.slice(0,boundary+1)).length;}const chunk=chars.slice(start,end).join('').trim();if(chunk)chunks.push(chunk);if(end===chars.length)break;start=Math.max(start+1,end-overlap);}
  return chunks;
}
export function validateImage(bytes,ext){
  const hex=bytes.subarray(0,12).toString('hex');
  return ['jpg','jpeg'].includes(ext)?hex.startsWith('ffd8ff'):ext==='png'?hex.startsWith('89504e470d0a1a0a'):ext==='webp'?bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP':false;
}
