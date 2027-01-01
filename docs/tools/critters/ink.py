# Paints critters for Moon Club, in the same inks as the rest of them. pip install skia-python pillow numpy, mkdir /tmp/critters,
# run one (python3 beaver.py), look at /tmp/critters, and then faces.py from the top of the repo puts both sizes where they go.
"""A small box of brushes for painting Moon Critters: soft shapes with furry edges, flat light and shade, and a dark ink line."""
import math, random
import numpy as np, skia
def C(h, a=1.0):
    h=h.lstrip('#'); return skia.Color(int(h[0:2],16),int(h[2:4],16),int(h[4:6],16),int(round(255*a)))
def mix(a,b,t):
    a=a.lstrip('#');b=b.lstrip('#'); return '#'+''.join('%02x'%int(round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t)) for i in (0,2,4))
def pts(s):
    """'x,y x,y! ...' where ! is a corner."""
    if not isinstance(s,str): return [(p[0],p[1],len(p)>2 and p[2]) for p in s]
    out=[]
    for w in s.split():
        k=w.endswith('!'); x,y=w.rstrip('!').split(','); out.append((float(x),float(y),k))
    return out
def flip(s,cx=500): return [(2*cx-x,y,k) for x,y,k in pts(s)][::-1]
def spline(P,closed=True,n=18):
    """Smooth through the points, sharp at the corners. Gives the line and which point each bit came after."""
    P=pts(P); m=len(P); out=[];idx=[]
    for i in range(m if closed else m-1):
        p1,p2=P[i],P[(i+1)%m]
        p0=P[(i-1)%m] if closed or i>0 else p1; p3=P[(i+2)%m] if closed or i+2<m else p2
        if p1[2]: p0=p1
        if p2[2]: p3=p2
        d=lambda a,b: max(1e-4,math.hypot(a[0]-b[0],a[1]-b[1])**.5)
        t0=0;t1=t0+d(p0,p1);t2=t1+d(p1,p2);t3=t2+d(p2,p3)
        for j in range(n):
            t=t1+(t2-t1)*j/n; r=[]
            for c in (0,1):
                A1=(t1-t)/(t1-t0)*p0[c]+(t-t0)/(t1-t0)*p1[c]; A2=(t2-t)/(t2-t1)*p1[c]+(t-t1)/(t2-t1)*p2[c]; A3=(t3-t)/(t3-t2)*p2[c]+(t-t2)/(t3-t2)*p3[c]
                B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2; B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3; r.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
            out.append(r); idx.append(i+j/n)
    if not closed: out.append(list(P[-1][:2])); idx.append(m-1)
    return np.array(out),np.array(idx)
class Art:
    def __init__(s,w=1000,h=1400,k=1.6,seed=7):
        s.w,s.h,s.k=w,h,k; s.surf=skia.Surface(int(w*k),int(h*k)); s.c=s.surf.getCanvas(); s.c.clear(0); s.c.scale(k,k); s.r=random.Random(seed); s.ink='#24161a'; s.soft=.8; s.pen=.72
    def path(s,P,fur=(),closed=True):
        """fur: (from point, to point, how long, how far apart, lean -1..1)"""
        q,idx=spline(P,closed); n=len(q); p=skia.Path()
        area=np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1]); sg=1 if area>0 else -1
        seg=np.hypot(*(np.roll(q,-1,0)-q).T); cum=np.concatenate([[0],np.cumsum(seg)]); tot=cum[-1] if closed else cum[-2]
        at=lambda l:(np.interp(l%tot if closed else min(l,tot),cum[:n+1] if closed else cum[:n],np.append(q[:,0],q[0,0]) if closed else q[:,0]),np.interp(l%tot if closed else min(l,tot),cum[:n+1] if closed else cum[:n],np.append(q[:,1],q[0,1]) if closed else q[:,1]))
        def nrm(l):
            a,b=at(l-3),at(l+3); dx,dy=b[0]-a[0],b[1]-a[1]; L=math.hypot(dx,dy) or 1; return (dy/L*sg,-dx/L*sg),(dx/L,dy/L)
        m=len(pts(P)); R=[]
        for f in fur:
            a,b,h,st,ln=f; la=np.interp(a,idx,cum[:n]); lb=np.interp(b,np.append(idx,m),np.append(cum[:n],tot)) if closed else np.interp(b,idx,cum[:n]); R.append((la,lb,h,st,ln))
        R.sort(); l=0; p.moveTo(*at(0)); i=0
        def smooth(a,b):
            for v in cum[:n]:
                if a<v<b: p.lineTo(*at(v))
            p.lineTo(*at(b) if b<tot or not closed else at(0))
        for la,lb,h,st,ln in R:
            if la>l: smooth(l,la)
            l=la
            while l<lb-st*.35:
                w=min(st*s.r.uniform(.55,1.5),lb-l); 
                if lb-l-w<st*.35: w=lb-l
                e=min(1,(l-la+w)/(st*1.4)+.25,(lb-l)/(st*1.4)+.25); hh=h*s.soft*s.r.uniform(.5,1.25)*e*min(1.25,w/st+.25)
                if s.r.random()<.2: smooth(l,l+w*.6); l+=w*.6; continue
                A,B=at(l),at(l+w); N,Tn=nrm(l+w*.5); tl=-ln*2.1+s.r.uniform(-.15,.15); M=at(l+w*.5); tip=(M[0]+N[0]*hh+Tn[0]*tl*hh*1.3,M[1]+N[1]*hh+Tn[1]*tl*hh*1.3)
                c1=(A[0]*.55+tip[0]*.45+N[0]*hh*.16-Tn[0]*tl*hh*.25,A[1]*.55+tip[1]*.45+N[1]*hh*.16-Tn[1]*tl*hh*.25); c2=(B[0]*.55+tip[0]*.45-N[0]*hh*.06-Tn[0]*tl*hh*.1,B[1]*.55+tip[1]*.45-N[1]*hh*.06-Tn[1]*tl*hh*.1)
                p.quadTo(*c1,*tip); p.quadTo(*c2,*B); l+=w
            l=lb
        if l<tot: smooth(l,tot)
        if closed: p.close()
        return p
    def fill(s,p,col,a=1,blur=0,grad=None):
        t=skia.Paint(AntiAlias=True,Color=C(col,a) if col else 0xFF000000)
        if grad: (x0,y0,x1,y1,cs)=grad[:5]; t.setShader(skia.GradientShader.MakeLinear([(x0,y0),(x1,y1)],[C(c) for c in cs],grad[5] if len(grad)>5 else None)); 
        if blur: t.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle,blur))
        s.c.drawPath(p,t)
    def glow(s,x,y,r,col,a=.5,inner=0):
        t=skia.Paint(AntiAlias=True); t.setShader(skia.GradientShader.MakeRadial((x,y),r,[C(col,a),C(col,a*.35),C(col,0)],[inner,inner+(1-inner)*.45,1])); s.c.drawCircle(x,y,r,t)
    def line(s,p,w=12,col=None,a=1): s.c.drawPath(p,skia.Paint(AntiAlias=True,Style=skia.Paint.kStroke_Style,StrokeWidth=w*s.pen,Color=C(col or s.ink,a),StrokeJoin=skia.Paint.kRound_Join,StrokeCap=skia.Paint.kRound_Cap))
    def blob(s,P,col,fur=(),ink=12,grad=None,paint=None,inkc=None):
        """A piece of it: filled, painted inside the lines by `paint`, then inked."""
        p=s.path(P,fur); s.fill(p,col,grad=grad)
        if paint: s.c.save(); s.c.clipPath(p,skia.ClipOp.kIntersect,True); paint(p); s.c.restore()
        if ink: s.line(p,ink,inkc)
        return p
    def hair(s,P,w,col=None,a=1,tail=.0):
        """One stroke that starts and ends fine."""
        q,_=spline(P,False,10); n=len(q); d=np.gradient(q,axis=0); L=np.hypot(d[:,0],d[:,1])+1e-6; N=np.stack([-d[:,1]/L,d[:,0]/L],1); u=np.linspace(0,1,n); e=(np.sin(np.pi*np.clip(u,0,1)**(1 if tail==0 else 1+tail))**.8*w/2)[:,None]
        A=q+N*e;B=(q-N*e)[::-1]; p=skia.Path(); p.moveTo(*A[0]); [p.lineTo(*v) for v in A[1:]]; [p.lineTo(*v) for v in B]; p.close(); s.fill(p,col or s.ink,a)
    def whisk(s,P,w,col=None,a=1):
        """Thick where it grows, nothing at the end."""
        q,_=spline(P,False,10); n=len(q); d=np.gradient(q,axis=0); L=np.hypot(d[:,0],d[:,1])+1e-6; N=np.stack([-d[:,1]/L,d[:,0]/L],1); e=((1-np.linspace(0,1,n))**.8*w/2)[:,None]
        A=q+N*e;B=(q-N*e)[::-1]; p=skia.Path(); p.moveTo(*A[0]); [p.lineTo(*v) for v in A[1:]]; [p.lineTo(*v) for v in B]; p.close(); s.fill(p,col or s.ink,a)
    def coat(s,clip,n,box,flow,ln,w,col,a=.5,seed=3,wave=.18):
        """Loose strokes of fur inside a shape. flow(x,y) gives the way it lies, in radians (0 is right, pi/2 is down)."""
        r=random.Random(seed); n=int(n*2.4); w*=.72; ln*=1.2; a*=.9; s.c.save(); s.c.clipPath(clip,skia.ClipOp.kIntersect,True); x0,y0,x1,y1=box; k=max(1,int((n*(x1-x0)/(y1-y0))**.5)); m=max(1,n//k)
        for j in range(m):
            for i in range(k):
                x=x0+(i+r.uniform(.1,.9)+(j%2)*.5)/k*(x1-x0); y=y0+(j+r.uniform(.1,.9))/m*(y1-y0); g=flow(x,y)+r.uniform(-wave,wave); L=ln*r.uniform(.6,1.4); b=r.uniform(-.25,.25)
                s.hair([(x,y),(x+math.cos(g+b)*L*.5,y+math.sin(g+b)*L*.5),(x+math.cos(g)*L,y+math.sin(g)*L)],w*r.uniform(.6,1.3),col,a*r.uniform(.5,1))
        s.c.restore()
    def eye(s,x,y,r,side,iris=('#1c3a12','#5cb02a'),lid=True,ring=None,look=(0,0),tall=1.08,pupil=.86):
        """Big and wet: dark all through, colour pooled at the bottom, one clean light at the top."""
        c=s.c
        if ring: o=skia.Path(); o.addOval(skia.Rect.MakeLTRB(x-r*1.24,y-r*tall*1.22,x+r*1.24,y+r*tall*1.2)); s.fill(o,ring)
        o=skia.Path(); o.addOval(skia.Rect.MakeLTRB(x-r,y-r*tall,x+r,y+r*tall)); s.fill(o,None,grad=(x,y-r,x,y+r*tall,[mix(iris[0],'#000000',.35),iris[0],iris[1]],[0,.55,1]))
        c.save(); c.clipPath(o,skia.ClipOp.kIntersect,True)
        t=skia.Paint(AntiAlias=True); t.setShader(skia.GradientShader.MakeRadial((x+look[0]*r,y+r*.78),r*.95,[C(mix(iris[1],'#ffffff',.35),.95),C(iris[1],.55),C(iris[1],0)],[0,.45,1])); c.drawOval(skia.Rect.MakeLTRB(x-r,y-r*tall,x+r,y+r*tall),t)
        rr=random.Random(5)
        for i in range(22):
            g=math.pi*(.08+.84*i/21); c.drawLine(x+math.cos(g)*r*.62,y+math.sin(g)*r*.62,x+math.cos(g)*r*.95,y+math.sin(g)*r*1.0,skia.Paint(AntiAlias=True,StrokeWidth=r*.035,Color=C(mix(iris[1],'#ffffff',.55),rr.uniform(.15,.5))))
        pu=skia.Path(); pr=r*pupil*.74; pu.addOval(skia.Rect.MakeLTRB(x-pr+look[0]*r,y-pr*1.12-r*.06,x+pr+look[0]*r,y+pr*1.06-r*.06)); s.fill(pu,'#08060b')
        s.fill(pu,'#08060b',.5,blur=r*.1)
        top=skia.Path(); top.addOval(skia.Rect.MakeLTRB(x-r*1.1,y-r*1.75,x+r*1.1,y-r*.42)); s.fill(top,'#000000',.35,blur=r*.12)
        c.restore()
        s.fill(s.dot(x-r*.3,y-r*.42,r*.27,r*.3),'#ffffff'); s.fill(s.dot(x+r*.34,y+r*.34,r*.11),'#ffffff',.85); s.fill(s.dot(x+r*.1,y+r*.62,r*.32,r*.13),'#ffffff',.22,blur=r*.05)
        s.line(o,r*.13)
        if lid:
            s.hair([(x-r*1.06,y-r*.18),(x-r*.72,y-r*.88*tall),(x,y-r*1.1*tall),(x+r*.72,y-r*.88*tall),(x+r*1.06,y-r*.18)],r*.3)
            e=-1 if side<0 else 1; s.whisk([(x+e*r*.93,y-r*.42),(x+e*r*1.2,y-r*.56),(x+e*r*1.42,y-r*.5)],r*.2)
    def dot(s,x,y,a,b=None): p=skia.Path(); b=b or a; p.addOval(skia.Rect.MakeLTRB(x-a,y-b,x+a,y+b)); return p
    def star(s,x,y,r,col='#ffffff',a=1,rot=0):
        p=skia.Path(); k=r*.14; P=[(0,-r),(r*.62,0),(0,r),(-r*.62,0)]; p.moveTo(x,y-r)
        for i in range(4): q=P[(i+1)%4]; p.quadTo(x+(k if i in (0,1) else -k),y+(-k if i in (0,3) else k),x+q[0],y+q[1])
        p.close(); s.fill(p,col,a)
    def finish(s,lit='#fff2d8',dim='#1a0f3a',a=.06,b=.2):
        """One light over all of it, from the top left, and a little of the night from underneath."""
        for cs,pos,m in (([C(lit,a),C(lit,0)],[(s.w*.1,0),(s.w*.6,s.h*.6)],skia.BlendMode.kSrcATop),([C(dim,0),C(dim,b)],[(s.w*.45,s.h*.45),(s.w*.95,s.h*1.02)],skia.BlendMode.kSrcATop)):
            t=skia.Paint(AntiAlias=True,BlendMode=m); t.setShader(skia.GradientShader.MakeLinear(pos,cs)); s.c.drawPaint(t)
    def image(s): return s.surf.makeImageSnapshot()
    def save(s,name,most=420,pad=2):
        from PIL import Image, ImageEnhance
        im=Image.fromarray(s.image().toarray(colorType=skia.ColorType.kRGBA_8888_ColorType),'RGBA'); al=im.getchannel('A'); im=ImageEnhance.Contrast(ImageEnhance.Color(im.convert('RGB')).enhance(1.3)).enhance(1.06).convert('RGBA'); im.putalpha(al); a=np.array(im)[:,:,3]; ys,xs=np.where(a>10); im=im.crop((max(0,xs.min()-pad),max(0,ys.min()-pad),xs.max()+pad,ys.max()+pad)); im.save(f'/tmp/critters/{name}-big.png'); k=most/max(im.size); im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS); im.save(f'/tmp/critters/{name}.png'); return im
