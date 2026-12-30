import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import worker from '../worker/worker.js';

// Node's Web Crypto does not expose Cloudflare's timingSafeEqual extension.
if (!crypto.subtle.timingSafeEqual) Object.defineProperty(crypto.subtle,'timingSafeEqual',{value:(a,b)=>timingSafeEqual(Buffer.from(a),Buffer.from(b))});

function setup() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../worker/schema.sql',import.meta.url),'utf8'));
  sqlite.exec("INSERT INTO users (username,password_hash,role) VALUES ('admin','unused','admin'),('staff','unused','operator')");
  const db = {
    prepare(sql) {
      let args=[];
      const query = {
        bind(...values){args=values;return query;},
        async first(){return sqlite.prepare(sql).get(...args)||null;},
        async all(){return {results:sqlite.prepare(sql).all(...args)};},
        async run(){const result = sqlite.prepare(sql).run(...args);return {meta:{changes:Number(result.changes)}};}
      }; return query;
    },
    async batch(statements){
      sqlite.exec('BEGIN');
      try {const results=[];for(const stmt of statements)results.push(await stmt.run());sqlite.exec('COMMIT');return results;}
      catch(e){sqlite.exec('ROLLBACK');throw e;}
    }
  };
  const env={DB:db,WEIGHBRIDGE_API_KEY:'test-only',JWT_SECRET_KEY:'local-test-secret-not-production',CORS_ORIGINS:'https://approved.example'};
  function token(user='admin',role='admin',expiry=Math.floor(Date.now()/1000)+3600){
    const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:user,role,exp:expiry});
    return unsigned+'.'+createHmac('sha256',env.JWT_SECRET_KEY).update(unsigned).digest('base64url');
  }
  const request = (url,options={},jwt=token()) => worker.fetch(new Request('https://api.example'+url, {
    ...options,headers:{Authorization:'Bearer '+jwt,...options.headers}
  }),env);
  return {sqlite,token,request};
}
const state = (quantity=5) => ({piles:[], inventory:[{id:'rice',name:'Rice',quantity}], productionBook:[], purchaseBook:[], salesBook:[], expenseBook:[], journal:[]});
function save(request,rev,data=state()) {
  return request('/api/state',{method:'POST',headers:{'Content-Type':'application/json',...(rev?{'X-RiceFlow-Revision':rev}:{})},body:JSON.stringify(data)});
}

test('role changes are authoritative and expired tokens are rejected',async()=>{
  const {request,token,sqlite}=setup();
  const oldAdmin = token();
  assert.equal((await request('/api/auth/users',{},oldAdmin)).status,200);
  sqlite.exec("UPDATE users SET role='operator' WHERE username='admin'");
  assert.equal((await request('/api/auth/users',{},oldAdmin)).status,403);
  assert.equal((await (await request('/api/auth/me',{},oldAdmin)).json()).role,'operator');
  assert.equal((await request('/api/auth/me',{},token('admin','admin',1))).status,401);
  sqlite.exec("DELETE FROM users WHERE username='admin'");
  assert.equal((await request('/api/auth/me',{},oldAdmin)).status,401);
});

test('revision prevents stale writes and malformed state cannot clear inventory', async()=>{
  const {request,sqlite}=setup();
  const initial=await request('/api/state');
  assert.equal(initial.headers.get('X-RiceFlow-Revision'),'empty');
  assert.equal(initial.headers.get('Cache-Control'),'no-store');
  assert.equal((await save(request,null)).status,428);
  const first=await save(request,'empty');
  assert.equal(first.status,200);
  const rev=first.headers.get('X-RiceFlow-Revision');
  assert.ok(rev && rev!=='empty');
  assert.equal((await save(request,'empty',state(999))).status,409);
  assert.equal((await save(request,rev,{inventory:[]})).status,400);
  assert.equal(sqlite.prepare("SELECT quantity FROM inventory WHERE id='rice'").get().quantity,5);
  const next=await save(request,rev,state(20));
  assert.equal(next.status,200);
  assert.notEqual(next.headers.get('X-RiceFlow-Revision'),rev);
  assert.equal((await save(request,rev,state(4))).status,409);
  assert.equal(sqlite.prepare("SELECT quantity FROM inventory WHERE id='rice'").get().quantity,20);
});

test('only configured origins receive CORS access',async()=>{
  const {request}=setup();
  const allowed=await request('/api/state',{method:'OPTIONS',headers:{Origin:'https://approved.example'}});
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),'https://approved.example');
  assert.match(allowed.headers.get('Access-Control-Allow-Headers'),/X-RiceFlow-Revision/i);
  const unlisted=await request('/api/state',{method:'OPTIONS',headers:{Origin:'https://riceflow-enterprise-unlisted.vercel.app'}});
  assert.equal(unlisted.headers.get('Access-Control-Allow-Origin'),null);
});

test('Google calendar requires logistics permissions',async()=>{
  const {request,token}=setup();
  const url='/api/calendar/google/events?from=2026-12-01&to=2027-01-01';
  const allowed=await request(url);
  assert.equal(allowed.status,200);assert.equal((await allowed.json()).configured,false);
  const denied=await request(url,{},token('staff','operator'));
  assert.equal(denied.status,403);
});

test('receipts are validated, retry-safe and never booked as sales or purchases',async()=>{
 const {sqlite,request,token}=setup();
 const data={id:crypto.randomUUID(),plate:'L 1812 CXD',gross:7000,tare:3000,net:4000};
 const post=(fields={},key='test-only')=>request('/api/webhooks/weighbridge',{method:'POST',headers:{'X-API-KEY':key,'Content-Type':'application/json'},body:JSON.stringify({...data,...fields})});
 assert.equal((await post({},'wrong')).status,401);
 assert.equal((await post({plate:'AEEDF'})).status,400);
 assert.equal((await post({net:7000})).status,400);
 assert.equal((await post()).status,200);
 assert.equal((await post()).status,200);
 assert.equal((await post({plate:'B 1 A'})).status,409);
 assert.equal((await post({id:crypto.randomUUID(),net:0,gross:0,tare:0})).status,202);
 const url='/api/finance/weighbridge';
 assert.equal((await request(url,{},token('staff','operator'))).status,403);
 const rows=await (await request(url)).json();
 assert.equal(rows.length,2);
 assert.equal(rows.find(r=>r.id===data.id).net,4000);
 for(const table of ['sales','purchases'])assert.equal(sqlite.prepare('select count(*) c from '+table).get().c,0);
});
for(const legacy of [true,false])test('expense round trip legacy='+legacy,async()=>{
 const {sqlite,request}=setup();
 if(legacy)sqlite.exec('DROP TABLE expenses;CREATE TABLE expenses(id TEXT PRIMARY KEY,expense_date TEXT NOT NULL,category TEXT NOT NULL,amount REAL NOT NULL,payment_source TEXT NOT NULL,recipient_name TEXT NOT NULL,description TEXT,logged_by TEXT NOT NULL)');
 const url='/api/finance/expenses';
 const res=await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:12000,description:'test',payment_type:'Transfer'})});
 assert.equal(res.status,201);
 const [entry]=await (await request(url)).json();
 assert.ok(entry.date);
 assert.equal(entry.payment_type,'Transfer');
 assert.equal(entry.amount,12000);
});
