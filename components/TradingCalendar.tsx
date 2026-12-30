import React, {useEffect,useMemo,useRef,useState} from 'react';
import * as Lucide from 'lucide-react';
import {API_BASE,getAuthHeaders} from '../config';

type Device = 'mobile'|'tablet'|'desktop';
type Item = {id:string;title:string;start:string;end:string;allDay:boolean;source:'local'|'google';etag?:string|null;editable?:boolean;riceflowId?:string|null;description?:string;location?:string;material?:string;tons?:number};
type CalendarResponse = {configured:boolean;connected:boolean;canWrite?:boolean;events:Item[];linkedIds?:string[];truncated?:boolean;error?:string};
type Draft = {id?:string;source:'local'|'google';etag?:string|null;requestId:string;title:string;startDate:string;endDate:string;startTime:string;endTime:string;allDay:boolean;description:string;location:string;material:string;tons:string};
interface TradingCalendarProps {state?:any;setState?:React.Dispatch<React.SetStateAction<any>>;syncReady?:boolean}
const TZ='Asia/Jakarta';
const DAY=86400000;
const materials=['Beras Premium','Beras Medium','Beras Patah (Broken)','Menir','Katul'];
const asDate=(day:string)=>new Date(day+'T00:00:00Z');
const addDays=(day:string,n:number)=>new Date(asDate(day).getTime()+n*DAY).toISOString().slice(0,10);
const firstOfMonth=(day:string)=>day.slice(0,7)+'-01';
const shiftMonth=(day:string,n:number)=>{const d=asDate(firstOfMonth(day));d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10);};
const weekStart=(day:string)=>addDays(day,-((asDate(day).getUTCDay()+6)%7));
const fmtDay=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('id-ID',{...options,timeZone:'UTC'}).format(asDate(day));
const dateKey=(raw:unknown)=>{if(typeof raw!=='string'&&typeof raw!=='number'&&!(raw instanceof Date))return '';const d=new Date(raw as any);if(!Number.isFinite(d.getTime()))return '';const p=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);const value=(type:string)=>p.find(x=>x.type===type)?.value;return `${value('year')}-${value('month')}-${value('day')}`;};
const timeKey=(raw:string)=>{const d=new Date(raw);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d):'09:00'};
const dayOf=(item:Item)=>item.allDay?item.start.slice(0,10):dateKey(item.start);
const lastDay=(item:Item)=>item.allDay?addDays(item.end.slice(0,10),-1):dateKey(new Date(new Date(item.end).getTime()-1));
const inDay=(item:Item,day:string)=>day>=dayOf(item)&&day<=lastDay(item);
const today=()=>dateKey(new Date());
function useDevice():Device {
  const choose=():Device=>window.innerWidth>=1200?'desktop':window.innerWidth>=768?'tablet':'mobile';
  const [device,setDevice]=useState<Device>(choose);
  useEffect(()=>{const listener=()=>setDevice(choose());window.addEventListener('resize',listener);return()=>window.removeEventListener('resize',listener)},[]);
  return device;
}
function localEvents(raw:any):Item[] {
  return (Array.isArray(raw)?raw:[]).flatMap((e:any)=>{
    const day=typeof e?.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)?e.date:dateKey(e?.start);
    if(!day||!e?.id||!Number.isFinite(asDate(day).getTime()))return [];
    return [{id:String(e.id),title:String(e.title||'Pengiriman'),start:day,end:addDays(day,1),allDay:true,source:'local' as const,material:String(e.material||''),tons:Number(e.tons)||0,description:String(e.description||'')}];
  });
}
function googleDraft(item:Item):Draft {
  return {id:item.id,source:item.source,etag:item.etag,requestId:crypto.randomUUID(),title:item.title,
    allDay:item.allDay,startDate:dayOf(item),endDate:item.allDay?lastDay(item):dateKey(item.end),
    startTime:item.allDay?'09:00':timeKey(item.start),endTime:item.allDay?'10:00':timeKey(item.end),
    description:item.description||'',location:item.location||'',material:item.material||materials[0],tons:item.tons?String(item.tons):''};
}
const emptyDraft=(day:string,source:'local'|'google'):Draft=>({source,requestId:crypto.randomUUID(),title:'',allDay:true,startDate:day,endDate:day,startTime:'09:00',endTime:'10:00',description:'',location:'',material:materials[0],tons:''});

export default function TradingCalendar({state,setState,syncReady=true}:TradingCalendarProps){
  const device=useDevice();
  const [selected,setSelected]=useState(today);
  const [refresh,setRefresh]=useState(0);
  const [remote,setRemote]=useState<CalendarResponse>({configured:false,connected:false,events:[]});
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState<{tone:'error'|'success',text:string}|null>(null);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [formError,setFormError]=useState('');
  const modal=useRef<HTMLDialogElement>(null);
  const month=firstOfMonth(selected);
  const start=weekStart(month);
  const end=addDays(start,42);
  const local=useMemo(()=>localEvents(state?.logisticsEvents),[state?.logisticsEvents]);

  useEffect(()=>{
    const abort=new AbortController();
    setLoading(true);
    const params=new URLSearchParams({from:start,to:end});
    fetch(`${API_BASE}/api/calendar/google/events?${params}`,{headers:getAuthHeaders(),signal:abort.signal})
      .then(async response=>{
        const data=await response.json().catch(()=>({}));
        if(abort.signal.aborted)return;
        if(!response.ok){
          setRemote(prev=>({...prev,...data,configured:data.configured??prev.configured,connected:false,events:[],error:data.error||'Google Calendar tidak dapat dimuat.'}));
          return;
        }
        setRemote({...data,configured:Boolean(data.configured),connected:Boolean(data.connected),events:Array.isArray(data.events)?data.events.map((e:any)=>({...e,source:'google'})):[]});
      })
      .catch(()=>{if(!abort.signal.aborted)setRemote(prev=>({...prev,connected:false,events:[],error:'Koneksi kalender tidak tersedia.'}));})
      .finally(()=>{if(!abort.signal.aborted)setLoading(false)});
    return()=>abort.abort();
  },[start,end,refresh]);
  useEffect(()=>{
    const update=()=>{if(document.visibilityState==='visible')setRefresh(v=>v+1)};
    const timer=window.setInterval(update,30000);
    window.addEventListener('focus',update);
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',update)};
  },[]);
  useEffect(()=>{
    if(draft&&!modal.current?.open)modal.current?.showModal();
  },[draft]);
  const linked=new Set([...(remote.linkedIds||[]),...remote.events.map(e=>e.riceflowId).filter(Boolean) as string[]]);
  const visibleLocal=local.filter(e=>!linked.has(e.id));
  const items=[...visibleLocal,...remote.events].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
  const current=items.filter(e=>inDay(e,selected));
  const week=Array.from({length:7},(_,i)=>addDays(weekStart(selected),i));
  const days=Array.from({length:42},(_,i)=>addDays(start,i));
  const unlinked=visibleLocal.filter(e=>dayOf(e)>=start&&dayOf(e)<end);
  const hasWrite=remote.connected&&remote.canWrite!==false;
  function openNew(){setFormError('');setDraft(emptyDraft(selected,hasWrite?'google':'local'));}
  function openItem(item:Item){
    if(item.source==='google'&&(!hasWrite||!item.editable)){setNotice({tone:'error',text:'Acara ini hanya dapat dibaca.'});return;}
    if(item.source==='local'&&remote.configured&&!remote.connected){setNotice({tone:'error',text:'Muat kembali kalender sebelum mengubah jadwal lokal.'});return;}
    setFormError('');setDraft(googleDraft(item));
  }
  const close=()=>{if(!busy){modal.current?.close();setDraft(null);setFormError('')}};
  function update<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(prev=>prev?{...prev,[key]:value}:prev)}
  async function save(ev:React.FormEvent){
    ev.preventDefault();if(!draft||busy)return;
    if(!draft.title.trim()){setFormError('Judul jadwal wajib diisi.');return;}
    if(draft.endDate<draft.startDate||(!draft.allDay&&draft.startDate===draft.endDate&&draft.endTime<=draft.startTime)){setFormError('Waktu selesai harus setelah waktu mulai.');return;}
    if(draft.source==='local'){
      if(!setState){setFormError('Data lokal tidak dapat disimpan.');return;}
      if(!Number.isFinite(Number(draft.tons))||Number(draft.tons)<=0){setFormError('Jumlah ton harus lebih dari nol.');return;}
      const record={id:draft.id||crypto.randomUUID(),title:draft.title.trim(),material:draft.material,tons:Number(draft.tons),description:draft.description,
        date:draft.startDate,start:draft.startDate+'T00:00:00+07:00',end:addDays(draft.startDate,1)+'T00:00:00+07:00'};
      setState(prev=>({...prev,logisticsEvents:[...(Array.isArray(prev.logisticsEvents)?prev.logisticsEvents:[]).filter((e:any)=>String(e.id)!==record.id),record]}));
      setNotice({tone:'success',text:'Jadwal lokal dibuat. Tunggu penyimpanan cloud sebelum menghubungkan ke Google.'});
      setSelected(draft.startDate);close();return;
    }
    setBusy(true);setFormError('');
    try{
      const body={title:draft.title.trim(),allDay:draft.allDay,start:draft.allDay?draft.startDate:draft.startDate+'T'+draft.startTime+':00+07:00',
        end:draft.allDay?addDays(draft.endDate,1):draft.endDate+'T'+draft.endTime+':00+07:00',
        description:draft.description,location:draft.location,requestId:draft.requestId,etag:draft.etag};
      const url=`${API_BASE}/api/calendar/google/events`+(draft.id?'/'+encodeURIComponent(draft.id):'');
      const response=await fetch(url,{method:draft.id?'PUT':'POST',headers:getAuthHeaders(),body:JSON.stringify(body)});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){setFormError(data.error||'Acara gagal disimpan.');if(response.status===409)setRefresh(v=>v+1);return;}
      setNotice({tone:'success',text:'Acara tersimpan di Google Calendar.'});setSelected(draft.startDate);
      modal.current?.close();setDraft(null);setRefresh(v=>v+1);
    }catch{setFormError('Koneksi terputus. Coba simpan lagi.');}finally{setBusy(false)}
  }
  async function remove(){
    if(!draft?.id||busy||!window.confirm('Hapus acara ini dari kalender?'))return;
    if(draft.source==='local'){
      setState?.(prev=>({...prev,logisticsEvents:(prev.logisticsEvents||[]).filter((e:any)=>String(e.id)!==draft.id)}));close();return;
    }
    setBusy(true);setFormError('');
    try{
      const response=await fetch(`${API_BASE}/api/calendar/google/events/${encodeURIComponent(draft.id)}`,{method:'DELETE',headers:getAuthHeaders(),body:JSON.stringify({etag:draft.etag})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){setFormError(data.error||'Acara gagal dihapus.');return;}
      setNotice({tone:'success',text:'Acara dihapus dari Google Calendar.'});modal.current?.close();setDraft(null);setRefresh(v=>v+1);
    }catch{setFormError('Koneksi terputus. Coba lagi.')}finally{setBusy(false)}
  }
  async function publish(){
    if(!unlinked.length||busy||!syncReady||!hasWrite)return;
    setBusy(true);
    try{
      const response=await fetch(`${API_BASE}/api/calendar/google/sync`,{method:'POST',headers:getAuthHeaders(),body:JSON.stringify({ids:unlinked.slice(0,20).map(e=>e.id)})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw Error(data.error||'Sinkronisasi gagal.');
      const synced=(data.results||[]).filter((r:any)=>r.status==='synced').length;
      const failed=(data.results||[]).length-synced;
      setNotice({tone:failed?'error':'success',text:`${synced} jadwal terhubung ke Google Calendar.${failed?' '+failed+' gagal; coba lagi.':''}`});
      setRefresh(v=>v+1);
    }catch(error){setNotice({tone:'error',text:error instanceof Error?error.message:'Sinkronisasi gagal.'})}
    finally{setBusy(false)}
  }
  function EventCard({event}:{event:Item}){
    return <button type="button" className={'rfc-event rfc-'+event.source} onClick={()=>openItem(event)}>
      <span className="rfc-event-marker"/><span className="rfc-event-body"><strong>{event.title}</strong><small>{event.allDay?'Seharian':timeKey(event.start)+' – '+timeKey(event.end)+' WIB'}{event.material?' · '+event.material:''}{event.tons?' · '+event.tons+' ton':''}</small></span>
      <span className="rfc-source">{event.source==='google'?'Google':'RiceFlow'}</span><Lucide.ChevronRight size={16}/>
    </button>
  }
  function Agenda({day}:{day:string}){
    const events=items.filter(e=>inDay(e,day));
    return <div className="rfc-agenda"><div className="rfc-agenda-head"><div><h4>{fmtDay(day,{weekday:'long',day:'numeric',month:'long'})}</h4><p>{events.length} jadwal</p></div><button className="rf-icon-button" type="button" onClick={()=>{setSelected(day);setDraft(emptyDraft(day,hasWrite?'google':'local'));setFormError('')}} aria-label="Tambah acara hari ini"><Lucide.Plus size={20}/></button></div>
      {events.length?events.map(event=><EventCard key={event.source+event.id} event={event}/>):<div className="rfc-empty"><Lucide.CalendarDays size={30}/><p>Tidak ada jadwal</p><span>Tambahkan pengiriman atau acara baru.</span></div>}</div>
  }
  const move=(n:number)=>setSelected(day=>device==='desktop'?shiftMonth(day,n):addDays(day,n*7));
  return <section className={'rfc rfc-device-'+device} aria-label="Kalender pengiriman">
    <header className="rfc-header">
      <div><h3>Kalender pengiriman</h3><p>Jadwal logistik perusahaan · WIB</p></div>
      <button type="button" className="rf-primary rfc-add" onClick={openNew}><Lucide.Plus size={18}/> <span>Acara baru</span></button>
    </header>
    <div className="rfc-connection">
      <div className="rfc-google-icon" aria-hidden="true"><span>31</span></div>
      <div className="rfc-connection-copy"><strong>Google Calendar</strong><small>{loading?'Memeriksa koneksi…':remote.connected?(hasWrite?'Terhubung · dua arah':'Terhubung · hanya baca'):remote.configured?'Koneksi bermasalah':'Belum dikonfigurasi'}</small></div>
      {hasWrite&&unlinked.length>0&&<button type="button" className="rf-secondary rfc-publish" onClick={publish} disabled={busy||!syncReady}><Lucide.UploadCloud size={16}/> Publikasikan {Math.min(20,unlinked.length)}</button>}
      <button type="button" className="rf-icon-button" aria-label="Muat ulang Google Calendar" onClick={()=>setRefresh(v=>v+1)} disabled={loading}><Lucide.RefreshCw size={18}/></button>
    </div>
    {remote.error&&<p className="rfc-notice rfc-error" role="alert">{remote.error}</p>}
    {remote.truncated&&<p className="rfc-notice">Sebagian acara belum ditampilkan. Pilih rentang yang lebih kecil.</p>}
    {notice&&<div className={'rfc-notice '+(notice.tone==='error'?'rfc-error':'rfc-success')} role="status">{notice.text}<button onClick={()=>setNotice(null)} className="rf-icon-button" aria-label="Tutup pesan"><Lucide.X size={16}/></button></div>}
    <div className="rfc-nav">
      <button type="button" className="rf-icon-button" aria-label="Sebelumnya" onClick={()=>move(-1)}><Lucide.ChevronLeft size={20}/></button>
      <h4>{fmtDay(selected,{month:'long',year:'numeric'})}</h4>
      <button type="button" className="rf-icon-button" aria-label="Berikutnya" onClick={()=>move(1)}><Lucide.ChevronRight size={20}/></button>
      <button type="button" className="rf-secondary" onClick={()=>setSelected(today())}>Hari ini</button>
      <span className="rfc-legend"><i className="rfc-local-dot"/>RiceFlow <i className="rfc-google-dot"/>Google</span>
    </div>
    {device==='desktop'?<div className="rfc-desktop">
      <div className="rfc-month">
        <div className="rfc-week-labels">{['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day=><span key={day}>{day}</span>)}</div>
        <div className="rfc-month-grid">{days.map(day=>{
          const events=items.filter(e=>inDay(e,day));return <button type="button" key={day} aria-label={fmtDay(day,{weekday:'long',day:'numeric',month:'long'})+' '+events.length+' jadwal'} aria-pressed={selected===day} onClick={()=>setSelected(day)} className={'rfc-day-cell '+(selected===day?'selected ':'')+(day.slice(0,7)!==month.slice(0,7)?'outside ':'')+(day===today()?'today':'')}><span>{Number(day.slice(8))}</span>{events.slice(0,2).map(e=><span className={'rfc-mini-event rfc-mini-'+e.source} key={e.source+e.id}>{e.title}</span>)}{events.length>2&&<small>+{events.length-2} lainnya</small>}</button>
        })}</div>
      </div><Agenda day={selected}/>
    </div>:<div className={device==='tablet'?'rfc-tablet':'rfc-mobile'}>
      <div className="rfc-week-strip" aria-label="Pilih tanggal">{week.map(day=><button type="button" key={day} aria-pressed={day===selected} onClick={()=>setSelected(day)}><small>{fmtDay(day,{weekday:'short'})}</small><strong>{Number(day.slice(8))}</strong><span className={items.some(e=>inDay(e,day))?'has-event':''}/></button>)}</div>
      {device==='tablet'?<div className="rfc-tablet-agendas"><Agenda day={selected}/><div className="rfc-week-summary"><h4>Minggu ini</h4>{week.map(day=><button type="button" key={day} className={'rfc-week-row '+(day===selected?'selected':'')} onClick={()=>setSelected(day)}><span>{fmtDay(day,{weekday:'short',day:'numeric',month:'short'})}</span><strong>{items.filter(e=>inDay(e,day)).length}</strong><Lucide.ChevronRight size={15}/></button>)}</div></div>:<Agenda day={selected}/>}
    </div>}
    <dialog ref={modal} className="rfc-dialog" aria-label={draft?.id?'Edit acara':'Acara baru'} onCancel={event=>{if(busy)event.preventDefault();else close()}} onClose={()=>setDraft(null)}>
      {draft&&<form onSubmit={save} className="rfc-form">
        <div className="rfc-form-title"><div><small>{draft.source==='google'?'Google Calendar':'Jadwal RiceFlow'}</small><h3>{draft.id?'Edit acara':'Acara baru'}</h3></div><button type="button" className="rf-icon-button" aria-label="Tutup acara" onClick={close} disabled={busy}><Lucide.X size={22}/></button></div>
        {formError&&<div className="rfc-notice rfc-error" role="alert">{formError}</div>}
        <label>Judul<input required maxLength={180} value={draft.title} onChange={e=>update('title',e.target.value)} placeholder="Pengiriman beras / armada"/></label>
        {draft.source==='google'&&<label className="rfc-checkbox"><input type="checkbox" checked={draft.allDay} onChange={e=>update('allDay',e.target.checked)}/> Acara seharian</label>}
        <div className="rfc-form-row"><label>Tanggal mulai<input type="date" required value={draft.startDate} onChange={e=>{update('startDate',e.target.value);if(e.target.value>draft.endDate)update('endDate',e.target.value)}}/></label>
          {draft.source==='google'&&<label>Tanggal selesai<input type="date" required min={draft.startDate} value={draft.endDate} onChange={e=>update('endDate',e.target.value)}/></label>}</div>
        {draft.source==='google'&&!draft.allDay&&<div className="rfc-form-row"><label>Mulai (WIB)<input type="time" required value={draft.startTime} onChange={e=>update('startTime',e.target.value)}/></label><label>Selesai (WIB)<input type="time" required value={draft.endTime} onChange={e=>update('endTime',e.target.value)}/></label></div>}
        {draft.source==='local'?<div className="rfc-form-row"><label>Material<select value={draft.material} onChange={e=>update('material',e.target.value)}>{materials.map(m=><option key={m}>{m}</option>)}</select></label><label>Jumlah (ton)<input type="number" min="0.01" step="0.01" required value={draft.tons} onChange={e=>update('tons',e.target.value)}/></label></div>:<label>Lokasi<input maxLength={300} value={draft.location} onChange={e=>update('location',e.target.value)} placeholder="Opsional"/></label>}
        <label>Catatan<textarea maxLength={4000} rows={3} value={draft.description} onChange={e=>update('description',e.target.value)} placeholder="Opsional"/></label>
        <div className="rfc-form-actions">{draft.id&&<button type="button" className="rfc-delete" disabled={busy} onClick={remove}><Lucide.Trash2 size={17}/> Hapus</button>}<button type="button" className="rf-secondary" onClick={close} disabled={busy}>Batal</button><button type="submit" className="rf-primary" disabled={busy}>{busy?'Menyimpan…':'Simpan'}</button></div>
      </form>}
    </dialog>
  </section>
}
