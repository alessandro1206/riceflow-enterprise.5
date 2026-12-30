from pathlib import Path
import csv, datetime as dt, json, os, re, shutil, subprocess, threading, time, urllib.request, uuid
from PIL import Image, ImageDraw, ImageFont, ImageOps
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'Projects'
SERVER='http://127.0.0.1:18436'
proc=None
def call(path,data=None,timeout=150):
    req=urllib.request.Request(SERVER+path,data=None if data is None else json.dumps(data).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=timeout) as r:
        return json.load(r)

def start_engine():
    global proc
    if proc and proc.poll() is None:
        call('/health',timeout=3)
        return
    exe=next((ROOT/'engine').rglob('llama-server.exe'),None)
    if not exe or not (ROOT/'model.gguf').exists():
        raise RuntimeError('Jalankan Download AI.cmd dahulu, atau gunakan mode Template.')
    for layers in ['99','0']:
        with open(ROOT/'engine.log','ab') as log:
            proc=subprocess.Popen([str(exe),'-m',str(ROOT/'model.gguf'),'-ngl',layers,'-c','8192','-np','1','--host','127.0.0.1','--port','18436'],stdout=log,stderr=log,env={k:v for k,v in os.environ.items() if not k.startswith("RICEFLOW_CF_")},creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        for _ in range(150):
            time.sleep(1)
            if proc.poll() is not None:break
            try:
                call('/health',timeout=2)
                if proc.poll() is None:return
            except OSError:pass
        if proc.poll() is None:proc.terminate();proc.wait()
    raise RuntimeError('Periksa engine.log dan driver Vulkan.')
def ask(role,brief):
    data=call('/v1/chat/completions',{'messages':[{'role':'system','content':'Anda '+role+' untuk pemasaran beras Indonesia. Gunakan bahasa Indonesia alami. Jangan karang harga, sertifikasi, asal, manfaat kesehatan atau kualitas. Jangan gunakan markdown. /no_think'},{'role':'user','content':brief[:5000]+' /no_think'}],'temperature':0.55,'max_tokens':850})
    result=re.sub(r'<think>.*?</think>','',data['choices'][0]['message']['content'],flags=re.S).strip()
    if not result:raise ValueError('Tidak ada jawaban dari model.')
    return result

themes=[
('Dari karung ke meja','Tunjukkan kemasan, lalu buka karung.','Ambil gambar beras dari dekat.','Akhiri dengan nasi di meja makan.'),
('Nasi hangat, lauk apa?','Sorot uap nasi yang baru matang.','Tambahkan lauk favorit keluarga.','Ajak penonton memilih lauk.'),
('Kenali isi kemasan','Tampilkan bagian depan kemasan.','Perlihatkan informasi pada label.','Ajak penonton membaca label.'),
('Di balik satu piring nasi','Mulai dengan sepiring nasi.','Potong ke proses pengemasan.','Tutup dengan tim di balik produk.'),
('Bekal hari ini','Tampilkan kotak bekal kosong.','Tambahkan nasi dan dua lauk.','Tampilkan isi bekal dari atas.'),
('Butir demi butir','Tunjukkan beras di sendok.','Tuang perlahan ke dalam wadah.','Akhiri dengan tampilan kemasan.'),
('Menu pilihan keluarga','Tampilkan dua pilihan lauk.','Sajikan masing-masing dengan nasi.','Tanyakan pilihan penonton.')]
def draft(brand,topic,idx,ai,report):
    title,a,b,c=themes[idx%len(themes)]
    if ai:
        start_engine()
        context='Merek: '+brand+'\nTopik dan fakta dari pemilik: '+topic+'\nIde: '+title
        report('01 / Strategi')
        plan=ask('perencana konten',context+'\nBuat satu konsep video 12 detik untuk satu audiens. Maksimal 50 kata.')
        report('02 / Naskah')
        script=ask('penulis naskah video',context+'\n'+plan+'\nTuliskan tiga adegan berdurasi empat detik, masing-masing dengan arahan kamera dan teks layar singkat.')
        report('03 / Caption')
        captions=ask('editor media sosial',context+'\n'+script+'\nBuat dua caption berbeda untuk TikTok dan Instagram. Beri label masing-masing dan tiga tagar relevan.')
        report('04 / Pemeriksaan')
        review=ask('pemeriksa fakta',context+'\nDraf:\n'+script+'\n'+captions+'\nSebutkan klaim yang perlu dicek, privasi dan izin gambar. Maksimal 70 kata. Jangan menyetujui otomatis.')
    else:
        plan=topic+'\nRekam satu cerita untuk keluarga yang memasak di rumah.'
        script='00–04  '+a+'\n04–08  '+b+'\n08–12  '+c
        captions=f'TikTok\n{title} · {brand}. Ceritakan versi kamu! #Beras #Nasi #DapurIndonesia\n\nInstagram\n{topic}. Yuk, intip cerita {brand} hari ini. Apa menu andalan di rumahmu? #MenuRumahan #Beras #Indonesia'
        review='Cocokkan label dengan kemasan. Pastikan izin rekaman dan periksa semua klaim sebelum unggah.'
    return f'{plan}\n\nNASKAH\n{script}\n\n{captions}\n\nPERIKSA SEBELUM UNGGAH\n{review}'

def folder():
    dest=OUT/(dt.datetime.now().strftime('%Y%m%d-%H%M%S')+'-'+uuid.uuid4().hex[:6])
    dest.mkdir(parents=True)
    return dest

def calendar(brand):
    dest=folder()
    with open(dest/'Planner.csv','w',newline='',encoding='utf-8-sig') as fp:
        writer=csv.writer(fp)
        writer.writerow(['Tanggal','Merek','Judul','Format','Pembuka','Isi','Penutup','Status','Views','Likes','Comments','Shares'])
        for i in range(30):
            title,a,b,c=themes[i%7]
            writer.writerow([dt.date.today()+dt.timedelta(days=i),"'" + brand if brand.lstrip().startswith(('=','+','-','@')) else brand,title,['Reels + TikTok','Carousel IG','Story IG','TikTok'][i%4],a,b,c,'Draft','','','',''])
    return dest

def art(brand,title,height,photo=None,overlay=False):
    img=Image.new('RGBA',(1080,height),(14,61,48,0 if overlay else 255))
    if photo:
        with Image.open(photo) as src:img=ImageOps.fit(ImageOps.exif_transpose(src).convert('RGBA'),img.size)
    d=ImageDraw.Draw(img)
    if not overlay and not photo:
        for i in range(11):
            x=700+i*40
            d.arc((x-900,300+i*38,x+400,1940+i*38),180,365,fill='#32745E',width=5)
        d.ellipse((560,155,980,575),fill='#EDBE67')
        for i in range(7):
            x=708+i*14;y=470-i*38
            d.ellipse((x-72,y-52,x-9,y+12),fill='#123F32')
            d.ellipse((x+6,y-32,x+68,y+30),fill='#123F32')
        d.line((694,533,809,202),fill='#123F32',width=9)
    elif photo or overlay:
        fade=Image.new('RGBA',img.size)
        fd=ImageDraw.Draw(fade)
        for y in range(height):
            alpha=max(0,min(230,int((y/height-.29)*420)))
            fd.line((0,y,1079,y),fill=(6,31,25,alpha))
        img=Image.alpha_composite(img,fade);d=ImageDraw.Draw(img)
    def font(n):return ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf' if os.name=='nt' else 'DejaVuSans-Bold.ttf',n)
    d.rounded_rectangle((64,96,1000,182),radius=22,fill='#123F32')
    d.text((94,110),brand,font=font(39),fill='#F3D394')
    for size in range(98,29,-3):
        f=font(size);lines=['']
        for word in title.split():
            trial=(lines[-1]+' '+word).strip()
            if d.textlength(trial,font=f)>878 and lines[-1]:lines.append(word)
            else:lines[-1]=trial
        if len(lines)<=4 and all(d.textlength(line,font=f)<=878 for line in lines):break
    if any(d.textlength(line,font=f)>878 for line in lines):raise ValueError('Pendekkan judul.')
    base=height-(380 if height>1500 else 145)
    for i,line in enumerate(lines):
        d.text((72,base-(len(lines)-i)*int(size*1.28)),line,font=f,fill='#FFFAE9')
    d.line((78,base+24,240,base+24),fill='#F3D394',width=8)
    return img

def render(brand,title,text,source,video):
    dest=folder()
    (dest/'Draft.txt').write_text(brand+'\n'+title+'\n\n'+text,encoding='utf-8')
    movie=source and Path(source).suffix.lower() in ('.mp4','.mov','.mkv','.avi','.webm')
    photo=source if source and not movie else None
    art(brand,title,1350,photo).convert('RGB').save(dest/'Instagram.png')
    if video:
        exe=shutil.which('ffmpeg') or next((Path.home()/'AppData/Local/Microsoft/WinGet/Packages').glob('Gyan.FFmpeg*/**/ffmpeg.exe'),None)
        if not exe:raise RuntimeError('FFmpeg tidak ditemukan.')
        args=[str(exe),'-hide_banner','-loglevel','error','-nostdin']
        if movie:
            art(brand,title,1920,overlay=True).save(dest/'Overlay.png')
            args+=['-i',source,'-i',str(dest/'Overlay.png'),'-filter_complex','[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[clip];[clip][1:v]overlay=0:0:enable=lt(t\\,4)[out]','-map','[out]']
        else:
            art(brand,title,1920,photo).convert('RGB').save(dest/'Cover.png')
            args+=['-i',str(dest/'Cover.png'),'-vf',"zoompan=z='min(zoom+0.00018,1.045)':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=288:s=1080x1920:fps=24"]
        subprocess.run(args+['-t','12','-an','-c:v','libx264','-threads','4','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(dest/'Reel.mp4')],check=True,creationflags=subprocess.CREATE_NO_WINDOW)
    return dest

def gui():
    root=tk.Tk()
    root.title('RiceFlow   /   Marketing Studio')
    root.geometry('1050x720');root.minsize(870,645)
    root.configure(bg='#F7F5EF')
    green='#113F34';cream='#F7F5EF'
    def label(p,t,n=11,bg=cream,fg=green):
        return tk.Label(p,text=t,bg=bg,fg=fg,font=('Segoe UI Semibold',n),anchor='w',justify='left')
    label(root,'   RiceFlow     /     MARKETING STUDIO                                            BUMI MAS    •    LOCAL',16,green,'white').pack(fill='x',ipady=14)
    status=tk.StringVar(value='Siap   •   Draf lokal, publikasi manual')
    tk.Label(root,textvariable=status,bg='#E5EAE0',fg=green,pady=10,anchor='w',padx=20).pack(side='bottom',fill='x')
    left=tk.Frame(root,bg=cream,width=320);left.pack(side='left',fill='y',padx=24,pady=16)
    right=tk.Frame(root,bg=cream);right.pack(side='left',fill='both',expand=True,padx=(0,24),pady=16)
    def field(t,v):
        label(left,t).pack(fill='x',pady=(6,4))
        entry=tk.Entry(left,font=('Segoe UI',11),width=32,relief='flat',bg='white',fg=green)
        entry.insert(0,v);entry.pack(ipady=6,fill='x')
        return entry
    brand=field('Merek','Beras Busur')
    topic=field('Topik dan fakta','Dari kemasan ke meja makan')
    label(left,'Ide konten').pack(fill='x',pady=(10,4))
    theme=ttk.Combobox(left,values=[t[0] for t in themes],state='readonly',font=('Segoe UI',10));theme.current(0);theme.pack(fill='x')
    title=field('Judul pada gambar',themes[0][0])
    def choose(e):
        title.delete(0,'end');title.insert(0,theme.get())
    theme.bind('<<ComboboxSelected>>',choose)
    ai=tk.BooleanVar(value=(ROOT/'model.gguf').exists())
    tk.Checkbutton(left,text='AI lokal Qwen  /  kosongkan untuk Template',variable=ai,bg=cream,fg=green).pack(anchor='w',pady=10)
    media=tk.StringVar()
    def pick():
        path=filedialog.askopenfilename(filetypes=[('Media','*.png *.jpg *.jpeg *.webp *.mp4 *.mov *.mkv *.avi *.webm')])
        if path:media.set(path);filename.config(text=Path(path).name[:35])
    buttons=[]
    def btn(parent,name,action,primary=False):
        x=tk.Button(parent,text=name,command=action,bg=green if primary else '#E1E9DF',fg='white' if primary else green,relief='flat',font=('Segoe UI Semibold',10),cursor='hand2',pady=7)
        x.pack(fill='x',pady=3);buttons.append(x)
    label(right,'Ruang editorial',19).pack(fill='x')
    label(right,'Sunting naskah dan caption sebelum ekspor. Video menggunakan judul saja.',10).pack(fill='x',pady=(2,12))
    editor=tk.Text(right,padx=20,pady=16,font=('Segoe UI',11),wrap='word',undo=True,relief='flat',fg='#193E36',spacing3=5)
    editor.pack(fill='both',expand=True)
    editor.insert('1.0',draft(brand.get(),topic.get(),0,False,None))
    busy=[False]
    def run(kind):
        if busy[0]:return
        b,t,i,use,head,s,src=brand.get().strip(),topic.get().strip(),theme.current(),ai.get(),title.get().strip(),editor.get('1.0','end').strip(),media.get()
        if not b or not head or len(b)>30 or len(head)>80:return messagebox.showerror('Periksa teks','Isi merek (maks. 30 karakter) dan judul (maks. 80).')
        busy[0]=True
        for x in buttons:x.config(state='disabled')
        editor.config(state='disabled')
        status.set('Sedang memproses…')
        def done(val,error):
            busy[0]=False
            editor.config(state='normal')
            for x in buttons:x.config(state='normal')
            if error:status.set('Proses gagal');messagebox.showerror('RiceFlow',error)
            elif kind=='draft':
                editor.delete('1.0','end');editor.insert('1.0',val);status.set('Draf siap diperiksa')
            else:
                status.set('Tersimpan  •  '+str(val));os.startfile(str(val))
        def work():
            try:
                if kind=='draft':val=draft(b,t,i,use,lambda v:root.after(0,status.set,v))
                elif kind=='calendar':val=calendar(b)
                else:val=render(b,head,s,src,kind=='video')
                root.after(0,done,val,None)
            except Exception as ex:root.after(0,done,None,str(ex))
        threading.Thread(target=work,daemon=True).start()
    btn(left,'Buat draf baru',lambda:run('draft'),True)
    btn(left,'Pilih foto atau video',pick)
    filename=label(left,'Ilustrasi bawaan',9);filename.pack(fill='x')
    btn(left,'Gunakan ilustrasi',lambda:(media.set(''),filename.config(text='Ilustrasi bawaan')))
    btn(left,'Planner 30 hari  ·  CSV',lambda:run('calendar'))
    btn(right,'Simpan teks + poster Instagram',lambda:run('poster'))
    btn(right,'Ekspor paket + video vertikal tanpa suara  ·  maks. 12 detik',lambda:run('video'),True)
    def close():
        if busy[0]:return messagebox.showinfo('RiceFlow','Tunggu proses selesai.')
        if proc and proc.poll() is None:proc.terminate()
        root.destroy()
    root.protocol('WM_DELETE_WINDOW',close)
    root.mainloop()

if __name__=='__main__':gui()


