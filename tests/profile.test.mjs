import test from 'node:test';
import assert from 'node:assert/strict';
import {Account, TablesDB, Users} from 'node-appwrite';
import handler from '../backend/agrilink-api/src/main.mjs';
import {labelFor} from '../backend/agrilink-api/src/policy.mjs';

let user, profile, staged, audit, failure, authCalls;
const exception=(message,code)=>Object.assign(new Error(message),{code});
function reset(role='shop_owner') {
  user={$id:'self',name:'Original Name',email:'original@example.com',emailVerification:true,status:true,labels:[labelFor(role)]};
  profile={$id:'self',userId:'self',name:user.name,email:user.email,phone:'09123456789',role,active:true};
  staged=null;audit=[];failure=null;authCalls=[];
}
Account.prototype.get=async()=>({...user});
Account.prototype.updateEmail=async({email,password})=>{
  authCalls.push('email');
  if(password!=='correct-password')throw exception('Invalid credentials',401);
  if(email==='taken@example.com')throw exception('Email already in use',409);
  user.email=email;user.emailVerification=false;return {...user};
};
Account.prototype.updateName=async({name})=>{authCalls.push('name');if(failure==='name')throw exception('Name update failed',400);user.name=name;return {...user};};
Users.prototype.updateName=async({userId,name})=>{assert.equal(userId,'self');user.name=name;};
Users.prototype.updateEmail=async({userId,email})=>{assert.equal(userId,'self');user.email=email;user.emailVerification=false;};
Users.prototype.updateEmailVerification=async({userId,emailVerification})=>{assert.equal(userId,'self');user.emailVerification=emailVerification;};
TablesDB.prototype.getRow=async({tableId,rowId})=>{assert.equal(tableId,'staff_profiles');assert.equal(rowId,'self');return {...profile};};
TablesDB.prototype.createTransaction=async()=>({$id:'tx'});
TablesDB.prototype.updateTransaction=async({commit,rollback})=>{
  if(commit){if(failure==='commit')throw exception('Commit failed',409);profile=staged.profile;audit=staged.audit;}
  if(rollback)staged=null;
};
TablesDB.prototype.updateRow=async({tableId,rowId,data,transactionId})=>{
  assert.equal(tableId,'staff_profiles');assert.equal(rowId,'self');assert.equal(transactionId,'tx');
  if(failure==='database')throw exception('Database unavailable',409);
  staged={profile:{...profile,...data},audit:[]};return staged.profile;
};
TablesDB.prototype.createRow=async({tableId,data,transactionId})=>{
  assert.equal(tableId,'audit_logs');assert.equal(transactionId,'tx');staged.audit.push(data);return data;
};
const patch=body=>handler({req:{path:'/profile',method:'PATCH',headers:{'x-appwrite-user-jwt':'fixture'},bodyText:JSON.stringify(body)},res:{json:(data,status=200)=>({data,status})},error:()=>{throw Error('Unexpected server error');}});
const values={name:'Updated Name',email:'original@example.com',phone:'09987654321'};
for(const role of ['super_admin','department_admin','agriculture_officer','shop_owner']) {
  test(`${role} can save their name and phone without a password`,async()=>{
    reset(role);const result=await patch(values);assert.equal(result.status,200);assert.equal(user.name,values.name);assert.equal(profile.phone,values.phone);assert.equal(result.data.profile.name,values.name);assert.deepEqual(authCalls,['name']);assert.equal(audit.length,1);
  });
}
test('Email changes update sign-in credentials and the returned profile; secrets are never persisted',async()=>{
  reset();const result=await patch({...values,email:' NEW@example.com ',currentPassword:'correct-password'});
  assert.equal(result.status,200);assert.equal(user.email,'new@example.com');assert.equal(profile.email,user.email);assert.equal(user.emailVerification,false);assert.equal(result.data.profile.email,user.email);
  assert.equal(JSON.stringify({profile,audit,response:result}).includes('correct-password'),false);
  assert.equal('currentPassword' in profile,false);assert.ok(profile.searchText.includes(user.email));
});
test('Phone can be cleared and names are trimmed; legacy name/phone saves still work',async()=>{
  reset();const result=await patch({name:'  Updated Name  ',phone:''});assert.equal(result.status,200);assert.equal(profile.name,'Updated Name');assert.equal(profile.phone,'');assert.equal(profile.email,user.email);
});
test('Case-only email changes do not require a password',async()=>{
  reset();const result=await patch({...values,email:'ORIGINAL@example.com'});assert.equal(result.status,200);assert.deepEqual(authCalls,['name']);
});
test('Invalid fields and attempted privilege changes do not mutate the account',async()=>{
  for(const body of [{...values,name:'   '},{...values,email:'not-an-email'},{...values,role:'super_admin'},{...values,userId:'someone-else'},{...values,phone:'1'.repeat(41)}]){
    reset();assert.equal((await patch(body)).status,422);assert.equal(user.name,'Original Name');assert.equal(profile.name,user.name);assert.deepEqual(authCalls,[]);
  }
});
test('Missing or incorrect email-change password leaves all profile data unchanged and does not expire the session',async()=>{
  for(const currentPassword of [undefined,'wrong-password']){
    reset();const result=await patch({...values,email:'new@example.com',currentPassword});assert.equal(result.status,422);assert.equal(user.email,'original@example.com');assert.equal(user.name,'Original Name');assert.equal(profile.name,user.name);assert.equal(audit.length,0);
  }
});
test('An existing email returns a conflict without changing the name or phone',async()=>{
  reset();const result=await patch({...values,email:'taken@example.com',currentPassword:'correct-password'});assert.equal(result.status,409);assert.equal(user.name,'Original Name');assert.equal(profile.phone,'09123456789');
});
test('Database staging failures do not change authentication details',async()=>{
  reset();failure='database';assert.equal((await patch({...values,email:'new@example.com',currentPassword:'correct-password'})).status,409);assert.deepEqual(authCalls,[]);
});
test('An auth name failure restores the original email and verification state',async()=>{
  reset();failure='name';assert.equal((await patch({...values,email:'new@example.com',currentPassword:'correct-password'})).status,400);assert.equal(user.email,'original@example.com');assert.equal(user.emailVerification,true);assert.equal(profile.name,'Original Name');assert.equal(audit.length,0);
});
test('Commit failures restore auth name, email and verification as well as rolling back the profile',async()=>{
  reset();failure='commit';assert.equal((await patch({...values,email:'new@example.com',currentPassword:'correct-password'})).status,409);assert.equal(user.name,'Original Name');assert.equal(user.email,'original@example.com');assert.equal(user.emailVerification,true);assert.equal(profile.name,'Original Name');assert.equal(audit.length,0);
});
