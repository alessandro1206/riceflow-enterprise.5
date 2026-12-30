const $=id=>document.getElementById(id)
let timer,waiting=false,version=0,objectUrl,delay
function notice(t,keep=false){clearTimeout(timer);$('notice').textContent=t;$('notice').hidden=!t;if(!keep)timer=setTimeout(()=>notice('',true),3500)}
async function api(url,body){
 const r=await fetch(url,body?{method:'POST',headers:{'X-Studio':'1'},body}:{})
 if(r.status===401){if(!$('gate').open)$('gate').showModal();throw Error('Masukkan kode yang benar.')}
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Gagal memuat. Periksa server dan ukuran berkas.')
 return r.headers.get('Content-Type').startsWith('image/')?r.blob():r.json()
}
function data(withPhoto=false){
 const f=new FormData()
 for(const id of ['brand','title','topic','text','theme','audiens','gaya','tujuan'])f.set(id,$(id).value)
 f.set('ai',$('mode').value)
 if(withPhoto&&$('photo').files.length)f.set('photo',$('photo').files[0])
 return f
}
function showFiles(container,row){
 container.replaceChildren()
 for(const file of row.files){
  const a=document.createElement('a');a.href='/export/'+row.folder+'/'+file+'?save';a.download=file;a.textContent='↓ '+file;container.append(a)
 }
}
function preview(){
 const v=++version;clearTimeout(delay)
 delay=setTimeout(async()=>{
 if(waiting||$('workspace').hidden)return
 try{const image=await api('/work/preview',data(true));if(v!==version)return
 URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(image);$('picture').src=objectUrl}
 catch(e){if(v===version)notice(e.message)}
 },450)
}
async function work(action){
 if(waiting)return
 if(!$('brand').value.trim()||!$('title').value.trim())return notice('Isi merek dan judul.')
 if(action==='draft'&&$('mode').value==='online'&&!confirm('Kirim brief teks ke Cloudflare Workers AI? Foto dan draf lama tetap di komputer.'))return
 if(action==='draft'&&$('text').value&&!confirm('Ganti naskah dan caption yang sedang diedit?'))return
 waiting=true;clearTimeout(delay);notice(action==='draft'?'Membuat draf…':'Menyiapkan berkas…',true)
 const controls=[...document.querySelectorAll('main button,main input,main textarea,main select')]
 const payload=data(['poster','video'].includes(action))
 controls.forEach(x=>x.disabled=true)
 try{
 const r=await api('/work/'+action,payload)
 if(action==='draft')$('text').value=r.text
 else{showFiles($('links'),r);if(!$('workspace').hidden)$('links').scrollIntoView({block:'nearest'});if(action==='calendar'){$('links').firstChild.click();if(!$('board').hidden)statistics()}}
 notice(action==='draft'?'Draf siap disunting':'Tersimpan di Proyek')
 }catch(e){notice(e.message)}finally{waiting=false;controls.forEach(x=>x.disabled=false);preview()}
}
function tab(history){
 $('board').hidden=true;$('home').classList.remove('active')
 $('workspace').hidden=history;$('list').hidden=!history;$('heading').textContent=history?'Proyek terbaru':'Buat konten';$('plan').hidden=history
 $('library').classList.toggle('active',history);$('compose').classList.toggle('active',!history)
}
$('library').onclick=async()=>{
 if(waiting)return
 tab(true)
 try{const rows=await api('/history');$('list').replaceChildren()
 if(!rows.length)$('list').textContent='Belum ada proyek.'
 for(const row of rows){
 const item=document.createElement('article'),links=document.createElement('div'),name=document.createElement('strong')
 name.textContent=row.folder.slice(0,15).replace(/(....)(..)(..)-(..)(..)(..)/,'$3/$2/$1 · $4:$5:$6');item.append(name)
 if(row.files.includes('Instagram.png')){const img=new Image();img.loading='lazy';img.src='/export/'+row.folder+'/Instagram.png';img.alt='Poster';item.append(img)}
 showFiles(links,row);item.append(links);$('list').append(item)
 }}catch(e){notice(e.message)}
}
$('compose').onclick=()=>{tab(false);preview()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('text').value);notice('Disalin')}catch{$('text').select();notice('Teks dipilih. Gunakan Salin.')}}
$('photo').onchange=()=>{const file=$('photo').files[0];if(file&&file.size>15*1024*1024){notice('Maksimal 15 MB');$('photo').value=''}
 $('photoName').textContent=$('photo').files[0]?.name||'＋ Pilih foto';preview()}
$('remove').onclick=()=>{$('photo').value='';$('photo').onchange()}
$('brand').oninput=$('title').oninput=preview
$('theme').onchange=()=>{$('title').value=$('theme').selectedOptions[0].text;preview()}
$('generate').onclick=()=>work('draft');$('plan').onclick=()=>work('calendar')
$('poster').onclick=()=>work('poster');$('video').onclick=()=>work('video')
async function init(){
 try{const info=await api('/info')
 $('network').textContent=info.wifi?'Wi-Fi pribadi':'Komputer ini'
 if(info.ai){$('mode').options[2].disabled=false;$('mode').options[2].textContent='Qwen lokal';$('mode').value='yes'}
 if(info.online){$('mode').options[0].disabled=false;$('mode').options[0].textContent='Cloudflare AI';$('mode').value='online'}
 $('mode').onchange()
 $('theme').replaceChildren(...info.themes.map((t,i)=>new Option(t,i)))
 document.querySelector('main').hidden=false;dashboard()
 }catch(e){if(!$('gate').open)notice(e.message,true)}
}
$('auth').onsubmit=async e=>{e.preventDefault();const f=new FormData();f.set('code',$('code').value);try{await api('/login',f);$('gate').close();init()}catch(err){$('err').textContent=err.message}}
$('gate').oncancel=e=>e.preventDefault()
const ideas=[
 [0,'Dari karung ke meja','Ikuti satu kemasan beras dari saat dibuka sampai nasi tersaji.','Sinematik','Kenalkan merek'],
 [1,'Tim sambal atau kecap?','Buat dua versi piring nasi dan ajak penonton memilih favoritnya.','Lucu','Ajak komentar'],
 [2,'Baca label dalam 12 detik','Sorot tiga detail yang benar-benar terlihat pada label kemasan.','Informatif','Edukasi produk'],
 [4,'Bekal lima warna','Susun lauk warna-warni di sekeliling nasi dalam satu kotak bekal.','Hangat','Undang pertanyaan'],
 [5,'Suara dapur','Rekam butir beras jatuh ke wadah untuk video jarak dekat.','Sinematik','Kenalkan merek']]
let pick=0
function idea(i){pick=i;$('ideaTitle').textContent=ideas[i][1];$('ideaNote').textContent=ideas[i][2]}
function choose(i){
 const [theme,title,topic,tone,goal]=ideas[i]
 if($('text').value&&!confirm('Buka brief baru dan kosongkan naskah saat ini?'))return
 $('theme').value=String(theme);$('title').value=title;$('topic').value=topic;$('gaya').value=tone;$('tujuan').value=goal
 $('text').value='';$('links').replaceChildren();$('compose').click();window.scrollTo(0,0)
}
$('shuffle').onclick=()=>idea((pick+1)%ideas.length)
$('useIdea').onclick=()=>choose(pick)
document.querySelectorAll('[data-idea]').forEach(el=>el.onclick=()=>choose(Number(el.dataset.idea)))
$('mode').onchange=()=>{
 $('privacy').textContent=$('mode').value==='online'?'Hanya brief teks dikirim ke Cloudflare. Jangan masukkan informasi rahasia.':'Brief diproses di komputer. Untuk AI online, jalankan Start Online.cmd.'
 $('engine').textContent=$('mode').selectedOptions[0].text
}
async function statistics(){
 try{const rows=await api('/history')
 for(const [id,name] of [['posters','Instagram.png'],['reels','Reel.mp4'],['plans','Planner.csv']])$(id).textContent=rows.filter(x=>x.files.includes(name)).length
 }catch(e){notice(e.message)}
}
function dashboard(){
 if(waiting)return
 tab(false);$('workspace').hidden=true;$('board').hidden=false;$('compose').classList.remove('active');$('home').classList.add('active');$('heading').textContent='Dasbor kreatif';idea(pick);statistics()
}
$('home').onclick=dashboard
init()
