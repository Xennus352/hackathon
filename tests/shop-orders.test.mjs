import test from 'node:test';
import assert from 'node:assert/strict';
import { Account, TablesDB } from 'node-appwrite';
import handler from '../backend/agrilink-api/src/main.mjs';
let profile, order, changedDuringTransaction, dashboardOrders;
Account.prototype.get=async()=>({$id:profile.userId,status:true,labels:[profile.role.replaceAll('_','')]});
TablesDB.prototype.getRow=async({tableId,transactionId})=>tableId==='staff_profiles'?profile:transactionId&&changedDuringTransaction?{...order,status:'rejected'}:{...order};
TablesDB.prototype.createTransaction=async()=>({$id:'tx'});
TablesDB.prototype.updateTransaction=async()=>({});
TablesDB.prototype.updateRow=async({tableId,data})=>{assert.equal(tableId,'shop_orders');Object.assign(order,data);return order;};
TablesDB.prototype.createRow=async()=>({});
TablesDB.prototype.listRows=async({tableId,queries=[]})=>{
  let rows=tableId==='shop_orders'?dashboardOrders:[];
  for(const raw of queries){const query=JSON.parse(raw);if(query.method==='equal')rows=rows.filter(row=>query.values.includes(row[query.attribute]));}
  return {rows,total:rows.length};
};
function reset(){profile={$id:'owner',userId:'owner',role:'shop_owner',active:true,shopId:'my-shop'};order={$id:'flutter-order',shop_id:'my-shop',status:'pending'};changedDuringTransaction=false;dashboardOrders=[order];}
const call=status=>handler({req:{path:'/shop-orders/flutter-order',method:'PATCH',headers:{'x-appwrite-user-jwt':'mock'},bodyText:JSON.stringify({status})},res:{json:(data,status=200)=>({data,status})},error:()=>{}});
for(const status of ['confirmed','rejected'])test(`Owner can mark a Flutter order ${status}`,async()=>{reset();assert.equal((await call(status)).status,200);assert.equal(order.status,status);});
test('Foreign owners and inactive staff cannot decide an order',async()=>{reset();profile.shopId='other-shop';assert.equal((await call('confirmed')).status,403);assert.equal(order.status,'pending');reset();profile.active=false;assert.equal((await call('rejected')).status,403);});
test('Final decisions, unsupported statuses and concurrent decisions are rejected',async()=>{reset();order.status='confirmed';assert.equal((await call('rejected')).status,409);reset();assert.equal((await call('completed')).status,422);reset();changedDuringTransaction=true;assert.equal((await call('confirmed')).status,409);assert.equal(order.status,'pending');});
test('Confirming an order adds its total once to monthly sales, with status, month and shop isolation',async()=>{
  reset();
  const now=new Date(),previous=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,15)).toISOString();
  const row=(id,status,total,updatedAt=now.toISOString(),shopId='my-shop')=>({$id:id,shop_id:shopId,status,total_mmk:total,quantity:1,item_id:'product',created_at:previous,$createdAt:previous,$updatedAt:updatedAt});
  Object.assign(order,row('flutter-order','pending',40000));
  dashboardOrders=[order,row('completed','completed',5000),row('pending','pending',100000),row('rejected','rejected',100000),row('cancelled','cancelled',100000),row('last-month','confirmed',20000,previous),row('another-shop','confirmed',90000,now.toISOString(),'other-shop')];
  const dashboard=()=>handler({req:{path:'/dashboard/shop',method:'GET',headers:{'x-appwrite-user-jwt':'mock'}},res:{json:(data,status=200)=>({data,status})},error:message=>{throw new Error(message);}});
  assert.equal((await dashboard()).data.metrics.monthlySales,5000);
  assert.equal((await call('confirmed')).status,200);
  const result=await dashboard();
  assert.equal(result.status,200);assert.equal(result.data.metrics.monthlySales,45000);
  assert.equal(result.data.metrics.confirmedOrders,2);assert.equal(result.data.metrics.completedOrders,1);
  assert.equal(result.data.popularProducts[0].quantitySold,3);
  assert.equal((await call('confirmed')).status,409);
  assert.equal((await dashboard()).data.metrics.monthlySales,45000);
});
