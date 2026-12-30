// Google Calendar integration: one explicitly shared company calendar, server-only service account.
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars/';
const SCOPES = 'https://www.googleapis.com/auth/calendar.events';
const BUSINESS_TZ = 'Asia/Jakarta';
const MAX_SYNC_IDS = 20;
const encoder = new TextEncoder();

function base64url(buffer) {
  const bytes = typeof buffer === 'string' ? encoder.encode(buffer) : new Uint8Array(buffer);
  let s = ''; for (const byte of bytes) s += String.fromCharCode(byte);
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function setup(env) {
  if (!env.GOOGLE_CALENDAR_ID || !env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON) return null;
  try {
    const account = JSON.parse(env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON);
    if (account.type !== 'service_account' || typeof account.client_email !== 'string' || !account.client_email ||
        typeof account.private_key !== 'string' || !account.private_key.includes('BEGIN PRIVATE KEY')) throw Error('Invalid key');
    const id = String(env.GOOGLE_CALENDAR_ID).trim();
    if (!id || id === 'primary' || id.length > 320) throw Error('Invalid calendar');
    return { account, id };
  } catch { throw new Error('Google Calendar configuration is invalid'); }
}
async function tokenFor(account, requestFetch) {
  const now = Math.floor(Date.now()/1000);
  const header = base64url(JSON.stringify({alg:'RS256',typ:'JWT',...(account.private_key_id?{kid:account.private_key_id}:{})}));
  const claims = base64url(JSON.stringify({iss:account.client_email,scope:SCOPES,aud:TOKEN_URL,iat:now,exp:now+3600}));
  const signingInput = header+'.'+claims;
  const pem = account.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
  const key = await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),
    {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,encoder.encode(signingInput));
  const response = await requestFetch(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:signingInput+'.'+base64url(sig)}),
    signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error('Google authorization failed');
  const token = await response.json();
  if (typeof token.access_token !== 'string' || !token.access_token) throw new Error('Missing access token');
  return token.access_token;
}
function dateKey(value) {
  if(typeof value!=='string' && typeof value!=='number') return null;
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:BUSINESS_TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
  const part = type => parts.find(p=>p.type===type)?.value;
  return part('year')+'-'+part('month')+'-'+part('day');
}
function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===value;
}
function nextDay(day) { return new Date(new Date(day+'T00:00:00Z').getTime()+86400000).toISOString().slice(0,10); }
function range(from,to) {
  if (!validDay(from) || !validDay(to)) return null;
  const min = new Date(from+'T00:00:00+07:00'),max = new Date(to+'T00:00:00+07:00');
  const delta = max.getTime()-min.getTime();
  if (delta<=0 || delta>93*86400000) return null;
  return {timeMin:min.toISOString(),timeMax:max.toISOString()};
}
async function stableId(id) {
  const buf=await crypto.subtle.digest('SHA-256',encoder.encode(String(id)));
  return 'rf'+Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('').slice(0,48);
}
function sanitized(item) {
  if (!item || item.status==='cancelled' || typeof item.id!=='string') return null;
  const start = item.start?.date || item.start?.dateTime;
  const end = item.end?.date || item.end?.dateTime;
  if (!start || !end) return null;
  return {id:item.id,title:String(item.summary||'Acara Google Calendar').slice(0,180),
    start,end,allDay:Boolean(item.start?.date),etag:typeof item.etag==='string'?item.etag:null,
    description:typeof item.description==='string'?item.description.slice(0,4000):'',
    location:typeof item.location==='string'?item.location.slice(0,300):'',
    editable:(!item.eventType||item.eventType==='default')&&Boolean(item.etag),
    riceflowId:typeof item.extendedProperties?.private?.riceflowId==='string'?item.extendedProperties.private.riceflowId:null};
}
function eventResource(local) {
  const id = String(local.id||'');
  const start = validDay(local.date) ? local.date : dateKey(local.start);
  const material = typeof local.material==='string' ? local.material.trim().slice(0,100) : '';
  const tons = Number(local.tons);
  if (!id || id.length>100 || !start || !material || !Number.isFinite(tons) || tons<=0 || tons>100000) return null;
  // Minimize data shared with Google: no driver name, plate, contacts, or client financial information.
  return {summary:'RiceFlow · Pengiriman '+material,
    description:'Jumlah: '+tons+' ton. Detail armada tersedia di RiceFlow.',
    start:{date:start},end:{date:nextDay(start)},
    extendedProperties:{private:{riceflowId:id,riceflowSource:'logistics'}}};
}
async function googleResponse(requestFetch, url, token, options={}) {
  return requestFetch(url,{...options,headers:{Authorization:'Bearer '+token,...(options.body?{'Content-Type':'application/json'}:{}),...options.headers},
    signal:AbortSignal.timeout(12000)});
}
export async function listGoogleCalendar(env, from, to, requestFetch=fetch) {
  const bounds=range(from,to);
  if (!bounds) return {status:400,data:{error:'Rentang kalender tidak valid (maks 93 hari).'}};
  try {
    const config=setup(env);
    if (!config) return {status:200,data:{configured:false,connected:false,events:[]}};
    const token=await tokenFor(config.account,requestFetch);
    const base=CALENDAR_API+encodeURIComponent(config.id)+'/events';
    let events=[],pageToken=null,more=false,canWrite=false;
    for(let i=0;i<4;i++){
      const params=new URLSearchParams({...bounds,singleEvents:'true',orderBy:'startTime',showDeleted:'false',
        maxResults:'250',timeZone:BUSINESS_TZ,fields:'accessRole,items(id,summary,status,start,end,etag,description,location,eventType,extendedProperties(private)),nextPageToken'});
      if(pageToken) params.set('pageToken',pageToken);
      const result=await googleResponse(requestFetch,base+'?'+params,token);
      if(!result.ok) return {status:502,data:{configured:true,connected:false,error:'Google Calendar tidak dapat diakses. Periksa akses kalender.'}};
      const page=await result.json();
      if(i===0)canWrite=['writer','owner'].includes(page.accessRole);
      events.push(...(Array.isArray(page.items)?page.items.map(sanitized).filter(Boolean):[]));
      pageToken=page.nextPageToken;
      if(!pageToken) break;
    }
    more=Boolean(pageToken);
    const {results:links}=await env.DB.prepare('SELECT riceflow_id FROM calendar_links WHERE calendar_id = ?').bind(config.id).all();
    return {status:200,data:{configured:true,connected:true,canWrite,events,linkedIds:(links||[]).map(row=>String(row.riceflow_id)),truncated:more}};
  } catch { return {status:502,data:{configured:true,connected:false,error:'Koneksi Google Calendar gagal. Periksa konfigurasi server.'}}; }
}

export async function publishGoogleCalendar(env, ids, requestFetch=fetch) {
  if (!Array.isArray(ids) || !ids.length || ids.length>MAX_SYNC_IDS || ids.some(id=>typeof id!=='string'||!id||id.length>100)) {
    return {status:400,data:{error:'Pilih 1–20 jadwal tersimpan.'}};
  }
  try {
    const config=setup(env);
    if(!config) return {status:503,data:{configured:false,error:'Google Calendar belum dikonfigurasi.'}};
    const row=await env.DB.prepare('SELECT state_json FROM system_state ORDER BY id ASC LIMIT 1').first();
    const state=row?.state_json?JSON.parse(row.state_json):{};
    const saved=Array.isArray(state.logisticsEvents)?state.logisticsEvents:[];
    const events=[...new Set(ids)].map(id=>({id,event:saved.find(item=>String(item?.id)===id)}));
    const token=await tokenFor(config.account,requestFetch);
    const base=CALENDAR_API+encodeURIComponent(config.id)+'/events';
    const results=[];
    for(const {id,event} of events) {
      const resource=event&&eventResource(event);
      if(!resource){results.push({id,status:'failed',reason:'Jadwal tidak tersimpan atau tidak valid.'});continue;}
      try {
        const linked=await env.DB.prepare('SELECT google_event_id FROM calendar_links WHERE calendar_id = ? AND riceflow_id = ?').bind(config.id,id).first();
        if(linked){results.push({id,status:'synced'});continue;}
        const eid=await stableId(id);
        const url=base+'/'+eid;
        const existing=await googleResponse(requestFetch,url,token);
        if(existing.ok){
          const item=await existing.json();
          if(item.extendedProperties?.private?.riceflowId!==id||item.extendedProperties?.private?.riceflowSource!=='logistics'){
            results.push({id,status:'failed',reason:'ID sudah digunakan oleh acara lain.'});continue;
          }
          // Existing Google copy may have been edited there; link it without overwriting it.
          await env.DB.prepare('INSERT OR IGNORE INTO calendar_links (calendar_id,riceflow_id,google_event_id) VALUES (?,?,?)').bind(config.id,id,eid).run();
          results.push({id,status:'synced'});
        }else if(existing.status===404){
          const create=await googleResponse(requestFetch,base+'?sendUpdates=none',token,{method:'POST',body:JSON.stringify({...resource,id:eid})});
          if(create.ok)await env.DB.prepare('INSERT OR IGNORE INTO calendar_links (calendar_id,riceflow_id,google_event_id) VALUES (?,?,?)').bind(config.id,id,eid).run();
          results.push({id,status:create.ok?'synced':'failed',...(create.ok?{}:{reason:create.status===409?'Sinkronisasi bersamaan. Coba lagi.':'Publikasi Google gagal.'})});
        }else results.push({id,status:'failed',reason:'Google Calendar tidak tersedia.'});
      }catch{results.push({id,status:'failed',reason:'Koneksi Google terputus.'});}
    }
    return {status:200,data:{configured:true,results}};
  }catch{return {status:502,data:{configured:true,error:'Sinkronisasi Google Calendar gagal. Periksa konfigurasi server.'}};}
}

function parseMutation(data) {
  const title=typeof data?.title==='string'?data.title.trim():'';
  if(!title||title.length>180||typeof data.allDay!=='boolean')return null;
  const description=typeof data.description==='string'?data.description:'';
  const location=typeof data.location==='string'?data.location:'';
  if(description.length>4000||location.length>300)return null;
  let start,end;
  if(data.allDay){
    if(!range(data.start,data.end))return null;
    start={date:data.start};end={date:data.end};
  }else{
    const pattern=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(\+07:00|Z)$/;
    if(typeof data.start!=='string'||typeof data.end!=='string'||!pattern.test(data.start)||!pattern.test(data.end)||
      !validDay(data.start.slice(0,10))||!validDay(data.end.slice(0,10)))return null;
    const startDate=new Date(data.start),endDate=new Date(data.end);
    const diff=endDate.getTime()-startDate.getTime();
    if(!Number.isFinite(diff)||diff<=0||diff>93*86400000)return null;
    start={dateTime:startDate.toISOString(),timeZone:BUSINESS_TZ};
    end={dateTime:endDate.toISOString(),timeZone:BUSINESS_TZ};
  }
  return {summary:title,description,location,start,end};
}
function mutationError(status) {
  if(status===412)return {status:409,data:{error:'Acara diubah di Google Calendar. Muat ulang sebelum menyimpan.'}};
  if(status===404||status===410)return {status:409,data:{error:'Acara telah dihapus atau tidak tersedia. Muat ulang kalender.'}};
  if(status===403)return {status:403,data:{error:'Akses tulis kalender belum diberikan.'}};
  return {status:502,data:{error:'Perubahan Google Calendar gagal. Coba lagi.'}};
}
export async function mutateGoogleCalendar(env, method, id, data, requestFetch=fetch) {
  if(method!=='POST'&&(!id||id.length>1024||!data?.etag||typeof data.etag!=='string'||data.etag.length>250))
    return {status:400,data:{error:'Identitas atau versi acara tidak valid.'}};
  const resource=method==='DELETE'?null:parseMutation(data);
  if(method!=='DELETE'&&!resource)return {status:400,data:{error:'Judul, rentang waktu, atau detail acara tidak valid.'}};
  if(method==='POST'&&(typeof data.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(data.requestId)))return {status:400,data:{error:'ID permintaan tidak valid.'}};
  try{
    const config=setup(env);
    if(!config)return {status:503,data:{error:'Google Calendar belum dikonfigurasi.'}};
    const token=await tokenFor(config.account,requestFetch);
    const base=CALENDAR_API+encodeURIComponent(config.id)+'/events';
    if(method==='POST'){
      const eid=await stableId('new:'+data.requestId);
      const body={...resource,id:eid,extendedProperties:{private:{riceflowSource:'calendar',riceflowRequestId:data.requestId}}};
      const response=await googleResponse(requestFetch,base+'?sendUpdates=none',token,{method:'POST',body:JSON.stringify(body)});
      if(response.ok)return {status:201,data:{event:sanitized(await response.json())}};
      if(response.status===409){
        const existing=await googleResponse(requestFetch,base+'/'+eid,token);
        if(existing.ok){
          const item=await existing.json();
          if(item.extendedProperties?.private?.riceflowRequestId===data.requestId)return {status:200,data:{event:sanitized(item)}};
        }
        return {status:409,data:{error:'Permintaan bertabrakan. Muat ulang kalender.'}};
      }
      return mutationError(response.status);
    }
    const url=base+'/'+encodeURIComponent(id);
    // Verify the current event is an editable standard event in the configured calendar.
    const current=await googleResponse(requestFetch,url,token);
    if(!current.ok)return mutationError(current.status);
    const item=await current.json();
    if((item.eventType&&item.eventType!=='default')||!item.etag)return {status:403,data:{error:'Jenis acara ini hanya bisa dibaca di RiceFlow.'}};
    if(item.etag!==data.etag)return mutationError(412);
    const response=await googleResponse(requestFetch,url+'?sendUpdates=none',token,{
      method:method==='DELETE'?'DELETE':'PATCH',
      headers:{'If-Match':data.etag},...(resource?{body:JSON.stringify(resource)}:{})
    });
    if(!response.ok)return mutationError(response.status);
    if(method==='DELETE')return {status:200,data:{success:true}};
    return {status:200,data:{event:sanitized(await response.json())}};
  }catch{return {status:502,data:{error:'Google Calendar tidak tersedia. Coba lagi.'}};}
}
