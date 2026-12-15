import test from 'node:test';
import assert from 'node:assert/strict';
import { Account, TablesDB } from 'node-appwrite';
import handler from '../backend/agrilink-api/src/main.mjs';
import { identityLabel, labelFor } from '../backend/agrilink-api/src/policy.mjs';

// Exercise the real handler and validators with an in-memory Appwrite boundary.
let profile;
let rows;
const table = name => rows[name] ??= new Map();
const put = (name, row) => { table(name).set(row.$id, row); return row; };
Account.prototype.get = async () => ({ $id: profile.userId, status: true, labels: [labelFor(profile.role)] });
TablesDB.prototype.getRow = async ({tableId, rowId}) => {
  const row = table(tableId).get(rowId);
  if (!row) throw Object.assign(new Error('Not found'), {code:404});
  return row;
};
TablesDB.prototype.listRows = async ({tableId, queries = []}) => {
  let result = [...table(tableId).values()];
  for (const raw of queries) {
    const query = JSON.parse(raw);
    if (query.method === 'equal') result = result.filter(row => query.values.includes(row[query.attribute]));
  }
  return {rows:result,total:result.length};
};
TablesDB.prototype.createRow = async ({tableId, rowId, data, permissions}) => put(tableId, {...data,$id:rowId,$permissions:permissions});
TablesDB.prototype.updateRow = async ({tableId, rowId, data}) => put(tableId, {...table(tableId).get(rowId),...data});
TablesDB.prototype.deleteRow = async ({tableId, rowId}) => { table(tableId).delete(rowId); };
TablesDB.prototype.createTransaction = async () => ({$id:'transaction'});
TablesDB.prototype.updateTransaction = async () => ({});
TablesDB.prototype.incrementRowColumn = async ({tableId,rowId,column,value}) => { const row=table(tableId).get(rowId);row[column]+=value;return row; };
TablesDB.prototype.decrementRowColumn = async ({tableId,rowId,column,value,min}) => {
  const row=table(tableId).get(rowId);
  if (row[column]-value<min) throw Object.assign(new Error('Insufficient stock'),{code:400});
  row[column]-=value;return row;
};
function reset(role='super_admin') {
  rows={};
  profile={$id:'actor',userId:'actor',role,active:true,...(role==='shop_owner'?{shopId:'shop-a'}:{})};
  put('staff_profiles',profile);
  put('shops',{$id:'shop-a',ownerId:role==='shop_owner'?'actor':'owner-a',status:'verified'});
  put('shops',{$id:'shop-b',ownerId:'owner-b',status:'verified'});
  put('categories',{$id:'cat-a',shopId:'shop-a',name:'Equipment'});
  put('categories',{$id:'cat-b',shopId:'shop-b',name:'Seeds'});
}
const payload = {name:'Sprayer',price:15000,unit:'piece',available:true,categoryId:'cat-a',stock:5};
async function call(path,method='GET',body) {
  return handler({req:{path,method,headers:{'x-appwrite-user-jwt':'in-memory-test'},bodyText:body===undefined?'':JSON.stringify(body)},res:{json:(data,status=200)=>({data,status})},error:message=>{throw new Error(message);}});
}
for (const role of ['super_admin','department_admin','shop_owner']) {
  test(`${role} product CRUD and stock ledger use the selected shop`, async () => {
    reset(role);
    const created=await call('/data/products','POST',{...payload,...(role==='shop_owner'?{}:{shopId:'shop-a'})});
    assert.equal(created.status,201,JSON.stringify(created.data));
    const product=created.data;
    assert.equal(product.shopId,'shop-a');assert.equal(product.stock,5);
    assert.equal(product.approvalStatus,'approved');
    assert.ok(product.$permissions.some(permission=>permission.includes(identityLabel('shop_owner',role==='shop_owner'?'actor':'owner-a'))));
    const movements=[...table('inventory_transactions').values()];
    assert.equal(movements.length,1);assert.equal(movements[0].quantity,5);assert.equal(movements[0].productId,product.$id);
    assert.equal((await call(`/data/products/${product.$id}`)).data.name,'Sprayer');
    assert.equal((await call(`/data/products/${product.$id}`,'PATCH',{price:17000})).status,200);
    assert.equal((await call('/inventory','POST',{productId:product.$id,quantity:3,reason:'Restock'})).status,201);
    assert.equal(table('products').get(product.$id).stock,8);
    assert.equal((await call(`/data/products/${product.$id}`,'DELETE')).status,200);
    assert.equal(table('products').size,0);
  });
}
test('Product creation rejects missing shops, foreign categories, and invalid initial stock',async()=>{
  reset();
  for(const body of [payload,{...payload,shopId:'shop-a',categoryId:'cat-b'},{...payload,shopId:'shop-a',stock:-1},{...payload,shopId:'shop-a',stock:1.5}]){
    const response=await call('/data/products','POST',body);assert.ok(response.status>=400,JSON.stringify(response));
  }
  assert.equal(table('products').size,0);assert.equal(table('inventory_transactions').size,0);
});
test('Shop owners cannot assign foreign shops or approve products',async()=>{
  reset('shop_owner');
  assert.equal((await call('/data/products','POST',{...payload,shopId:'shop-b'})).status,403);
  assert.equal((await call('/data/products','POST',{...payload,approvalStatus:'approved'})).status,403);
});
test('Products involved in active orders cannot be deleted',async()=>{
  reset();const {data:product}=await call('/data/products','POST',{...payload,shopId:'shop-a'});
  put('orders',{$id:'order-a',shopId:'shop-a',status:'pending'});
  put('order_items',{$id:'item-a',shopId:'shop-a',orderId:'order-a',productId:product.$id});
  assert.equal((await call(`/data/products/${product.$id}`,'DELETE')).status,409);
  assert.ok(table('products').has(product.$id));
});

test('Shop owners can edit admin-created products without losing their existing images',async()=>{
  reset();put('file_records',{$id:'admin-image',ownerId:'actor',kind:'product-images'});
  const {data:product}=await call('/data/products','POST',{...payload,shopId:'shop-a',imageIds:['admin-image']});
  profile={$id:'owner-a',userId:'owner-a',role:'shop_owner',active:true,shopId:'shop-a'};put('staff_profiles',profile);
  const updated=await call(`/data/products/${product.$id}`,'PATCH',{price:19000,imageIds:['admin-image']});
  assert.equal(updated.status,200,JSON.stringify(updated.data));
  assert.deepEqual(updated.data.imageIds,['admin-image']);assert.equal(updated.data.approvalStatus,'approved');
});
test('Foreign product edits and deletes are rejected by the actual API handler',async()=>{
  reset('shop_owner');put('products',{$id:'foreign-product',shopId:'shop-b'});
  for(const method of ['PATCH','DELETE'])assert.equal((await call('/data/products/foreign-product',method,method==='PATCH'?{price:1}:undefined)).status,403);
  assert.ok(table('products').has('foreign-product'));
});

test('Only verified shops can create products, for both owners and administrators',async()=>{
  for(const role of ['super_admin','department_admin','shop_owner'])for(const status of ['pending','rejected','suspended']){
    reset(role);table('shops').get('shop-a').status=status;
    const result=await call('/data/products','POST',{...payload,...(role==='shop_owner'?{}:{shopId:'shop-a'})});
    assert.equal(result.status,403);assert.match(result.data.error,/verified shops/);
    assert.equal(table('products').size,0);assert.equal(table('inventory_transactions').size,0);
  }
});
test('Editing all metadata preserves the product, its stock, and the inventory history',async()=>{
  reset('shop_owner');
  const {data:product}=await call('/data/products','POST',payload);
  const before=[...table('inventory_transactions').values()];
  const fields={name:'Updated sprayer',description:'Updated description',categoryId:'cat-a',category:'Equipment',price:21000,unit:'box',available:false,imageIds:[]};
  for(let repeat=0;repeat<3;repeat++){
    const result=await call(`/data/products/${product.$id}`,'PATCH',fields);
    assert.equal(result.status,200,JSON.stringify(result.data));
    for(const [key,value] of Object.entries(fields))assert.deepEqual(result.data[key],value,key);
    assert.equal(result.data.stock,5);assert.equal(result.data.$id,product.$id);
    assert.equal(table('products').size,1);assert.deepEqual([...table('inventory_transactions').values()],before);
  }
  const cleared=await call(`/data/products/${product.$id}`,'PATCH',{description:'',categoryId:null,category:'',imageIds:[]});
  assert.equal(cleared.status,200);assert.equal(cleared.data.description,'');assert.equal(cleared.data.categoryId,null);
  assert.deepEqual([...table('inventory_transactions').values()],before);
});
test('Product stock edits set an exact quantity and repeated saves never add stock',async()=>{
  reset('shop_owner');const {data:product}=await call('/data/products','POST',payload);
  for(let repeat=0;repeat<3;repeat++){
    const result=await call(`/data/products/${product.$id}`,'PATCH',{stock:8,expectedStock:5,name:'Same product'});
    assert.equal(result.status,200);assert.equal(result.data.stock,8);
    assert.equal(table('inventory_transactions').size,2);assert.equal(table('products').size,1);
  }
  const lower=await call(`/data/products/${product.$id}`,'PATCH',{stock:2,expectedStock:8});
  assert.equal(lower.status,200);assert.equal(lower.data.stock,2);
  assert.deepEqual([...table('inventory_transactions').values()].map(row=>row.quantity),[5,3,-6]);
});
test('Stale product edits cannot overwrite stock reserved by a concurrent order',async()=>{
  reset('shop_owner');const {data:product}=await call('/data/products','POST',payload);
  table('products').get(product.$id).stock=3;
  const metadata=await call(`/data/products/${product.$id}`,'PATCH',{name:'New name'});
  assert.equal(metadata.status,200);assert.equal(metadata.data.stock,3);
  const conflict=await call(`/data/products/${product.$id}`,'PATCH',{stock:7,expectedStock:5});
  assert.equal(conflict.status,409);assert.equal(table('products').get(product.$id).stock,3);
  assert.equal(table('inventory_transactions').size,1);
});
test('Verified-shop products are discoverable without a separate approval state',async()=>{
  reset('shop_owner');const {data:product}=await call('/data/products','POST',payload);
  table('products').get(product.$id).approvalStatus='pending';
  const result=await handler({req:{path:'/public/products',method:'GET',query:{shopId:'shop-a'},headers:{},bodyText:''},res:{json:(data,status=200)=>({data,status})},error:message=>{throw new Error(message);}});
  assert.equal(result.status,200);assert.equal(result.data.rows.length,1);assert.equal(result.data.rows[0].$id,product.$id);
});

test('Removed product fields cannot be recreated through create or edit requests',async()=>{
  reset('shop_owner');
  const {data:product}=await call('/data/products','POST',payload);
  const before=[...table('inventory_transactions').values()];
  const removed={batchNumber:'BATCH',registrationNumber:'REG',expiryDate:'2030-01-01T00:00:00.000Z',lowStockThreshold:2};
  for(const [key,value] of Object.entries(removed)){
    assert.equal((await call('/data/products','POST',{...payload,[key]:value})).status,403);
    assert.equal((await call(`/data/products/${product.$id}`,'PATCH',{[key]:value})).status,403);
    assert.ok(!(key in table('products').get(product.$id)));
  }
  assert.equal(table('products').size,1);assert.deepEqual([...table('inventory_transactions').values()],before);
});
