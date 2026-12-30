import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { listGoogleCalendar,publishGoogleCalendar,mutateGoogleCalendar } from '../worker/google-calendar.js';

const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const serviceAccount=JSON.stringify({type:'service_account',client_email:'local-test@example.invalid',private_key:privateKey.export({format:'pem',type:'pkcs8'})});
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json'}});
function setup(){
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE system_state (id INTEGER PRIMARY KEY,state_json TEXT); CREATE TABLE calendar_links (calendar_id TEXT,riceflow_id TEXT,google_event_id TEXT,PRIMARY KEY(calendar_id,riceflow_id),UNIQUE(calendar_id,google_event_id));');
  db.prepare('INSERT INTO system_state VALUES (?,?)').run(1,JSON.stringify({logisticsEvents:[{id:'legacy',title:'Private driver / plate',material:'Beras',tons:8,date:'2026-12-30'}]}));
  const DB={prepare(sql){let args=[];const q={bind(...a){args=a;return q},async first(){return db.prepare(sql).get(...args)},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}};return q}};
  const env={DB,GOOGLE_CALENDAR_ID:'company@example.invalid',GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON:serviceAccount};
  const events=new Map();
  const calls=[];
  let counter=0;
  const requestFetch=async(input,options={})=>{
    const url=new URL(input);
    if(url.hostname==='oauth2.googleapis.com'){
      assert.match(String(options.body),/grant_type=urn/);return json({access_token:'mock-access'});
    }
    assert.equal(url.hostname,'www.googleapis.com');
    assert.equal(options.headers.Authorization,'Bearer mock-access');
    const id=url.pathname.split('/').at(-1);
    const method=options.method||'GET';
    const body=options.body?JSON.parse(options.body):null;
    calls.push({method,id,body});
    if(method==='GET'&&id==='events')return json({accessRole:'writer',items:[...events.values()]});
    if(method==='GET')return events.has(id)?json(events.get(id)):json({},404);
    if(method==='POST'){
      if(events.has(body.id))return json({},409);
      const event={...body,etag:'"v'+(++counter)+'"',status:'confirmed'};events.set(body.id,event);return json(event,201);
    }
    if(!events.has(id))return json({},404);
    if(options.headers['If-Match']!==events.get(id).etag)return json({},412);
    if(method==='PATCH'){
      const event={...events.get(id),...body,etag:'"v'+(++counter)+'"'};events.set(id,event);return json(event);
    }
    if(method==='DELETE'){events.delete(id);return new Response(null,{status:204});}
    throw Error('Unexpected request');
  };
  return {env,events,calls,requestFetch};
}
test('unconfigured service reports disconnected and invalid range is rejected',async()=>{
  const result=await listGoogleCalendar({},'2026-12-01','2027-01-01');
  assert.equal(result.status,200);assert.equal(result.data.configured,false);
  assert.equal((await listGoogleCalendar({},'2026-02-30','2027-01-01')).status,400);
});
test('publishing saved legacy entries is idempotent and keeps external changes',async()=>{
  const {env,events,calls,requestFetch}=setup();
  const first=await publishGoogleCalendar(env,['legacy'],requestFetch);
  assert.equal(first.data.results[0].status,'synced');
  assert.equal(events.size,1);
  const [id,event]=[...events.entries()][0];
  assert.doesNotMatch(JSON.stringify(event),/Private driver|plate/);
  events.set(id,{...event,summary:'Moved in Google',start:{date:'2026-12-31'},end:{date:'2027-01-01'}});
  const list=await listGoogleCalendar(env,'2026-12-01','2027-01-04',requestFetch);
  assert.equal(list.data.events[0].title,'Moved in Google');assert.deepEqual(list.data.linkedIds,['legacy']);
  await publishGoogleCalendar(env,['legacy'],requestFetch);
  assert.equal(calls.filter(c=>c.method==='POST').length,1);
  events.delete(id);
  const deleted=await listGoogleCalendar(env,'2026-12-01','2027-01-04',requestFetch);
  assert.deepEqual(deleted.data.events,[]);assert.deepEqual(deleted.data.linkedIds,['legacy']);
});
test('Google events can be created, edited and deleted with version protection',async()=>{
  const {env,events,requestFetch}=setup();
  const data={requestId:'0f3e6ea7-a1dd-40f3-802f-a75e96ba528b',title:'Truck delivery',allDay:false,start:'2026-12-30T09:30:00+07:00',end:'2026-12-30T10:30:00+07:00',description:'Notes',location:'Warehouse'};
  const created=await mutateGoogleCalendar(env,'POST',null,data,requestFetch);
  assert.equal(created.status,201);
  const event=created.data.event;
  assert.equal(event.start,'2026-12-30T02:30:00.000Z');
  const retry=await mutateGoogleCalendar(env,'POST',null,data,requestFetch);assert.equal(retry.status,200);assert.equal(events.size,1);
  const edited=await mutateGoogleCalendar(env,'PUT',event.id,{...data,title:'Updated',etag:event.etag},requestFetch);
  assert.equal(edited.status,200);assert.equal(edited.data.event.title,'Updated');
  assert.equal((await mutateGoogleCalendar(env,'DELETE',event.id,{etag:event.etag},requestFetch)).status,409);
  assert.equal((await mutateGoogleCalendar(env,'DELETE',event.id,{etag:edited.data.event.etag},requestFetch)).status,200);
  assert.equal(events.size,0);
});
