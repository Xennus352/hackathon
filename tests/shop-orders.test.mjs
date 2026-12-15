import test from 'node:test';
import assert from 'node:assert/strict';
import { Account, TablesDB } from 'node-appwrite';
import handler from '../backend/agrilink-api/src/main.mjs';
let profile, order, changedDuringTransaction;
Account.prototype.get=async()=>({$id:profile.userId,status:true,labels:[profile.role.replaceAll('_','')]});
TablesDB.prototype.getRow=async({tableId,transactionId})=>tableId==='staff_profiles'?profile:transactionId&&changedDuringTransaction?{...order,status:'rejected'}:{...order};
TablesDB.prototype.createTransaction=async()=>({$id:'tx'});
TablesDB.prototype.updateTransaction=async()=>({});
TablesDB.prototype.updateRow=async({tableId,data})=>{assert.equal(tableId,'shop_orders');Object.assign(order,data);return order;};
TablesDB.prototype.createRow=async()=>({});
function reset(){profile={$id:'owner',userId:'owner',role:'shop_owner',active:true,shopId:'my-shop'};order={$id:'flutter-order',shop_id:'my-shop',status:'pending'};changedDuringTransaction=false;}
const call=status=>handler({req:{path:'/shop-orders/flutter-order',method:'PATCH',headers:{'x-appwrite-user-jwt':'mock'},bodyText:JSON.stringify({status})},res:{json:(data,status=200)=>({data,status})},error:()=>{}});
for(const status of ['confirmed','rejected'])test(`Owner can mark a Flutter order ${status}`,async()=>{reset();assert.equal((await call(status)).status,200);assert.equal(order.status,status);});
test('Foreign owners and inactive staff cannot decide an order',async()=>{reset();profile.shopId='other-shop';assert.equal((await call('confirmed')).status,403);assert.equal(order.status,'pending');reset();profile.active=false;assert.equal((await call('rejected')).status,403);});
test('Final decisions, unsupported statuses and concurrent decisions are rejected',async()=>{reset();order.status='confirmed';assert.equal((await call('rejected')).status,409);reset();assert.equal((await call('completed')).status,422);reset();changedDuringTransaction=true;assert.equal((await call('confirmed')).status,409);assert.equal(order.status,'pending');});
