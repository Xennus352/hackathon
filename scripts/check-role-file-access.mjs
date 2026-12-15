import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Client,Functions} from 'node-appwrite';
const config=JSON.parse(readFileSync('backend/schema.json'));
const accounts=JSON.parse(readFileSync('/tmp/agrilink-test-accounts.json'));
const sessions=JSON.parse(readFileSync('/tmp/agrilink-test-sessions.json'));
const state=JSON.parse(readFileSync('/tmp/agrilink-test-artifacts.json'));
const owner=accounts[4],admin=accounts[0];
async function call(account,path,method='GET',body,expected=200){const c=new Client().setEndpoint(config.endpoint).setProject(config.projectId);if(account)c.setSession(sessions[account.id]);const result=await new Functions(c).createExecution({functionId:'agrilink-api',xpath:path,method,body:body?JSON.stringify(body):undefined});const data=JSON.parse(result.responseBody||'{}');assert.equal(result.responseStatusCode,expected,`${path}: ${data.error||''}`);return data;}
const login=await call(null,'/auth/login','POST',{email:owner.email,password:owner.password});sessions[owner.id]=login.secret;
const file=await call(owner,'/files','POST',{kind:'shop-verification-documents',file:{name:'verification.png',content:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2VbQAAAAASUVORK5CYII='}},201);
state.artifacts.push({table:'file_records',id:file.id});writeFileSync('/tmp/agrilink-test-artifacts.json',JSON.stringify(state,null,2));
await call(admin,`/staff/${owner.id}`,'PATCH',{role:'agriculture_officer'});
try{
 const officer=await call(null,'/auth/login','POST',{email:owner.email,password:owner.password});sessions[owner.id]=officer.secret;
 await call(owner,`/files/${file.id}`,'GET',undefined,403);
 state.results.push({name:'Role changes revoke historical private file API access',status:'passed'});console.log('PASS Role changes revoke historical private file API access');
}finally{await call(admin,`/staff/${owner.id}`,'PATCH',{role:'shop_owner'});writeFileSync('/tmp/agrilink-test-artifacts.json',JSON.stringify(state,null,2));}
