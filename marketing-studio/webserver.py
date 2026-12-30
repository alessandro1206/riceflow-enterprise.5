from pathlib import Path
import io, os, sys, socket, ipaddress, secrets, threading, tempfile, webbrowser, re, json
from flask import Flask, request, abort, jsonify, send_file
from werkzeug.serving import make_server
from PIL import Image, ImageOps
import studio, cloud_ai

ROOT=Path(__file__).resolve().parent
if ROOT.name=='Creative Dashboard' and (ROOT.parent/'studio.py').exists():
    studio.OUT=ROOT.parent/'Projects'
    studio.ROOT=ROOT.parent
PORT=8790
LAN='--wifi' in sys.argv
HOST='127.0.0.1'
if LAN:
    ips=[str(a) for a in map(ipaddress.ip_address,socket.gethostbyname_ex(socket.gethostname())[2]) if any(a in ipaddress.ip_network(c) for c in ['192.168.0.0/16','172.16.0.0/12','10.0.0.0/8'])]
    if not ips:sys.exit('No private network found. Use Start Website.cmd.')
    HOST=next((ip for ip in ips if ip.startswith('192.168.')),ips[0])
URL=f'http://{HOST}:{PORT}'
CODE=secrets.token_hex(8)
if __name__=='__main__' and '--online' in sys.argv and not cloud_ai.configured():
    import getpass
    print('Cloudflare Workers AI | credentials for this session only')
    os.environ['RICEFLOW_CF_ACCOUNT']=input('Account ID: ').strip()
    os.environ['RICEFLOW_CF_TOKEN']=getpass.getpass('Workers AI token (hidden): ').strip()
    if not cloud_ai.configured():sys.exit('Check the account ID and token.')
app=Flask(__name__,static_folder=None)
app.config['MAX_CONTENT_LENGTH']=16*1024*1024
lock=threading.Lock()
files=('Instagram.png','Draft.txt','Planner.csv','Reel.mp4')
def valid(folder):
    return bool(re.fullmatch(r'\d{8}-\d{6}-[a-f0-9]{6}',folder))
@app.before_request
def check():
    if request.host!=URL[7:] and not (not LAN and request.host=='localhost:8790'):abort(403)
    if request.headers.get('Sec-Fetch-Site')=='cross-site' and request.path!='/':abort(403)
    if request.method=='POST' and (request.headers.get('Origin')!='http://'+request.host or request.headers.get('X-Studio')!='1'):abort(403)
    if LAN and request.path not in ['/','/login','/app.js','/style.css'] and not secrets.compare_digest(request.cookies.get('rf','').encode(),CODE.encode()):abort(401)
@app.after_request
def protect(r):
    r.headers['Content-Security-Policy']="default-src 'self'; img-src 'self' blob:; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    r.headers['Cache-Control']='no-store'
    r.headers['X-Content-Type-Options']='nosniff'
    r.headers['Referrer-Policy']='no-referrer'
    return r
@app.get('/')
def page():return send_file(ROOT/'web.html')
@app.get('/app.js')
def script():return send_file(ROOT/'web.js',mimetype='application/javascript')
@app.get('/style.css')
def style():return send_file(ROOT/'web.css',mimetype='text/css')
@app.post('/login')
def login():
    if not secrets.compare_digest(request.form.get('code','').strip().encode(),CODE.encode()):abort(401)
    r=jsonify(ok=True);r.set_cookie('rf',CODE,httponly=True,samesite='Strict');return r
@app.get('/info')
def info():
    return jsonify(online=cloud_ai.configured(),ai=(studio.ROOT/'model.gguf').is_file() and bool(next((studio.ROOT/'engine').rglob('llama-server.exe'),None)),themes=[x[0] for x in studio.themes],wifi=LAN)
@app.get('/history')
def history():
    rows=[]
    if studio.OUT.exists():
        for d in sorted(studio.OUT.iterdir(),reverse=True):
            if not valid(d.name) or not d.is_dir() or d.is_symlink():continue
            names=[n for n in files if (d/n).is_file() and not (d/n).is_symlink()]
            if names:rows.append(dict(folder=d.name,files=names))
            if len(rows)==60:break
    return jsonify(rows)
@app.get('/export/<folder>/<filename>')
def asset(folder,filename):
    if not valid(folder) or filename not in files:abort(404)
    p=studio.OUT/folder/filename
    if not p.is_file() or not p.resolve().is_relative_to(studio.OUT.resolve()):abort(404)
    return send_file(p,as_attachment='save' in request.args or filename.endswith('.csv'),conditional=True)
@app.post('/work/<action>')
def work(action):
    if action not in ('preview','draft','poster','video','calendar'):abort(404)
    f=request.form
    brand=f.get('brand','').strip()
    topic=f.get('topic','').strip()
    title=f.get('title','').strip()
    text=f.get('text','').strip()
    if not 0<len(brand)<=30 or not 0<len(title)<=80 or len(topic)>1500 or len(text)>20000:abort(400)
    if not lock.acquire(False):return jsonify(error='Studio sedang bekerja. Coba lagi sebentar.'),409
    try:
        if action=='draft':
            idx=int(f.get('theme',0))
            if idx<0 or idx>=len(studio.themes):abort(400)
            if f.get('ai')=='online':
                brief={'merek':brand,'judul':title,'fakta':topic,'ide':studio.themes[idx][0]}
                for key in ('audiens','gaya','tujuan'):
                    brief[key]=f.get(key,'')[:100]
                return jsonify(text=cloud_ai.generate(brief))
            context=' · '.join([topic]+[f.get(k,'')[:100] for k in ('audiens','gaya','tujuan')]) if f.get('ai')=='yes' else topic
            return jsonify(text=studio.draft(brand,context,idx,f.get('ai')=='yes',lambda v:None))
        if action=='calendar':dest=studio.calendar(brand)
        else:
            with tempfile.TemporaryDirectory(dir=ROOT) as temp:
                source=None
                if 'photo' in request.files:
                    source=str(Path(temp)/'photo.png')
                    with Image.open(request.files['photo'].stream,formats=['JPEG','PNG','WEBP']) as im:
                        if im.width*im.height>25000000:raise ValueError('Maksimal 25 MP.')
                        im.thumbnail((2600,2600))
                        ImageOps.exif_transpose(im).convert('RGB').save(source)
                if action=='preview':
                    im=studio.art(brand,title,1350,source).convert('RGB')
                    im.thumbnail((540,675));buf=io.BytesIO();im.save(buf,'JPEG',quality=92);buf.seek(0)
                    return send_file(buf,mimetype='image/jpeg')
                dest=studio.render(brand,title,text,source,action=='video')
        return jsonify(folder=dest.name,files=[n for n in files if (dest/n).is_file()])
    except Exception as exc:
        print(type(exc).__name__,str(exc)[:200],flush=True)
        return jsonify(error=str(exc) if isinstance(exc,(ValueError,RuntimeError)) else 'Gagal memproses. Periksa berkas dan jendela server.'),400
    finally:lock.release()

if __name__=='__main__':
    http=make_server(HOST,PORT,app,threaded=True)
    print('RiceFlow Marketing Studio  '+URL,flush=True)
    if LAN:print('Trusted private Wi-Fi only. HTTP is not encrypted. Session code: '+CODE,flush=True)
    if '--quiet' not in sys.argv:threading.Timer(1,webbrowser.open,args=[URL]).start()
    try:http.serve_forever()
    finally:
        if studio.proc and studio.proc.poll() is None:studio.proc.terminate()
