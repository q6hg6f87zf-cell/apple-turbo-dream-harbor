# Films the built-in GIFs: gifs.py [ids...] -> public/gifs/*.webp and a contact sheet
from playwright.sync_api import sync_playwright
import subprocess,sys,http.server,threading,os,json,time,io,base64
from PIL import Image
R='/home/claude/apple-turbo-dream-harbor/';FPS=12;OUT='/home/claude/work/gifs/'
subprocess.run(['/opt/npm-tools/node_modules/.bin/esbuild','/tmp/g/entry.ts','--bundle','--format=esm','--outfile=/tmp/g/entry.js','--log-level=error','--resolve-extensions=.ts,.tsx,.js,.json'],check=True)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p): p=p.split('?')[0].lstrip('/') or 'index.html';a='/tmp/g/'+p;return a if os.path.exists(a) else R+'public/'+p
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8134),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
L=open('/home/claude/work/gifs.js').read();want=sys.argv[1:]
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);p=b.new_page();p.set_default_timeout(120000);p.on('pageerror',lambda e:print('ERR',str(e)[:600]))
    p.goto('http://127.0.0.1:8134/');p.wait_for_function('!!window.film');p.add_script_tag(content=L);ids=p.evaluate('LIST.map(x=>x.id)')
    for id in ids:
        if want and id not in want: continue
        t=time.time();fr=p.evaluate('([id,f])=>film(LIST.find(x=>x.id===id),f)',[id,FPS]);ims=[Image.open(io.BytesIO(base64.b64decode(x.split(',')[1]))).convert('RGB') for x in fr]
        n0={'peek':12,'sneaky':14,'wow':6,'bye':2}.get(id,0);ims=ims[n0:]+ims[:n0];ims[0].save(OUT+id+'-0.webp',quality=78,method=6)
        ims[0].save(OUT+id+'.webp',save_all=True,append_images=ims[1:],duration=round(1000/FPS),loop=0,quality=62,method=4)
        s=Image.new('RGB',(240*4,240));[s.paste(ims[int(len(ims)*q/4)],(q*240,0)) for q in range(4)];s.resize((480,120)).save(OUT+id+'.jpg',quality=85)
        print(id,len(ims),round(os.path.getsize(OUT+id+'.webp')/1024),'KB',round(time.time()-t,1),'s',flush=True)
    b.close()
