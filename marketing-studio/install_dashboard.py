from pathlib import Path
import shutil,sys,subprocess
import flask,PIL
ROOT=Path(__file__).resolve().parent
def install(dest):
    dest.mkdir(parents=True,exist_ok=True)
    names=['webserver.py','web.js','web.css','web.html','studio.py','cloud_ai.py','Start Website.cmd','Start WiFi.cmd','Start Online.cmd','README.md']
    for name in names:
        existing=dest/name
        if existing.exists() and existing.read_bytes()!=(ROOT/name).read_bytes():
            raise FileExistsError('Existing file preserved: '+str(existing))
    for name in names:
        if not (dest/name).exists():shutil.copy2(ROOT/name,dest/name)
if __name__=='__main__':
    d=Path('D:/RiceFlow Marketing Studio/Creative Dashboard')
    install(d)
    print('Installed in',d)
    online=input('Use online AI now? Requires a Cloudflare Workers AI token. [Y/N] ').lower().strip()=='y'
    sys.exit(subprocess.call([sys.executable,'-B',str(d/'webserver.py')]+(['--online'] if online else []),cwd=d))
