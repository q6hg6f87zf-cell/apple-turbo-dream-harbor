from ink import *
def draw():
    A=Art(1300,1680,seed=21); A.c.translate(0,36); D='#231614'; A.ink=D; X=620
    fur='#8f7462'; sh='#6a5346'; dk='#4b3930'; lt='#b79c86'; hi='#cbb29c'; cream='#f6eee2'; cs='#d3c3b2'; horn='#b98d5e'; hs='#855c38'; hl='#ecd0a0'
    F=lambda P:flip(P,X)
    M=lambda m,P:pts(P) if m<0 else F(P)
    # ---- what's behind it: the barrel and the back legs ----
    def leg(P,c,s,hoof,shade=1):
        def pa(p): A.fill(A.path([(x+22,y,k) for x,y,k in P]),s); 
        q=A.blob(P,c,paint=pa); return q
    for m in (-1,1):
        P=M(m,"400,1120 372,1220 380,1330 372,1440 380,1520 466,1520 474,1440 478,1330 500,1200 500,1120")
        A.blob(P,mix(fur,sh,.55),paint=lambda p:(A.fill(A.path([(x+(30 if m<0 else 14),y,k) for x,y,k in P]),dk),A.coat(p,30,(370,1130,880,1420),lambda x,y:1.57,46,7,'#3a2b25',.5,seed=3+m)))
        H=M(m,"372,1500 364,1560 352,1600! 486,1600! 480,1560 470,1500"); A.blob(H,'#2c2226',paint=lambda p:A.fill(A.path([(x-10,y-26,k) for x,y,k in H]),'#4a3c40')); A.hair([(620+m*(620-420),1520),(620+m*(620-420),1560),(620+m*(620-419),1600)],8,'#120c0e')
    B="620,820 450,840 340,930 300,1060 330,1190 430,1270 620,1290 810,1270 910,1190 940,1060 900,930 790,840"
    def barrel(p): A.fill(A.path("780,800 860,960 850,1120 760,1260 980,1290 990,820",fur=[(0,4,26,48,.4)]),sh); A.coat(p,120,(290,850,950,1280),lambda x,y:1.57+(x-X)/560,58,8,dk,.45,seed=2); A.coat(p,70,(290,850,600,1180),lambda x,y:1.57+(x-X)/560,58,8,hi,.5,seed=6); A.fill(A.path("330,1210 620,1230 920,1200 920,1320 330,1320",fur=[(0,2,24,44,0)]),cs)
    A.blob(B,fur,fur=[(0,4.5,20,48,.6),(7.5,11.8,20,48,-.6)] and [(1,4.6,20,48,-.6),(7.4,11,20,48,.6)],paint=barrel)
    # ---- front legs ----
    for m in (-1,1):
        P=M(m,"486,1080 470,1200 486,1330 476,1390 484,1470 480,1530 586,1530 590,1470 596,1390 590,1330 612,1200 614,1080")
        def pa(p): A.fill(A.path([(x+(52 if m<0 else 30),y,k) for x,y,k in P]),sh); A.coat(p,46,(470,1100,770,1480),lambda x,y:1.57,48,7,dk,.5,seed=7+m); A.coat(p,20,(478,1100,540,1480) if m<0 else (630,1100,700,1480),lambda x,y:1.57,48,7,hi,.5,seed=8); A.fill(A.path([(440,1462,0),(620,1480,0),(800,1462,0),(800,1560,0),(440,1560,0)],fur=[(0,2,-18,26,0)]),cream)
        A.blob(P,fur,paint=pa)
        H=M(m,"474,1508 462,1566 446,1616! 604,1616! 600,1566 592,1508"); A.blob(H,'#33272b',paint=lambda p:A.fill(A.path([(x-16,y-34,k) for x,y,k in H]),'#5a494d')); A.hair([(X+m*(X-530),1530),(X+m*(X-528),1572),(X+m*(X-527),1616)],9,'#120c0e')
    # ---- the mane ----
    N="620,660 500,690 424,780 392,900 410,1020 470,1120 548,1190 620,1236 692,1190 770,1120 830,1020 848,900 816,780 740,690"
    def mane(p):
        A.fill(A.path("700,660 760,800 770,950 720,1080 620,1240 900,1240 900,660",fur=[(0,4,36,56,.5)]),cs); A.fill(A.path("430,660 520,800 620,850 720,800 810,660 620,600",fur=[(0,4,44,50,0)]),'#b9a594')
        A.coat(p,90,(400,780,840,1200),lambda x,y:1.57-(x-X)/900,78,8,'#a8937f',.55,seed=4); A.coat(p,40,(400,800,640,1120),lambda x,y:1.57-(x-X)/900,70,8,'#ffffff',.8,seed=5)
    A.blob(N,cream,fur=[(1,7,44,62,-.55),(7,13,44,62,.55)],paint=mane)
    # ---- antlers: velvet at the bottom, bone at the tips ----
    def tine(P,w0,w1,m):
        q,_=spline(P,False,16); n=len(q); d=np.gradient(q,axis=0); L=np.hypot(d[:,0],d[:,1])+1e-6; Nn=np.stack([-d[:,1]/L,d[:,0]/L],1); u=np.linspace(0,1,n); w=((w0*(1-u)+w1*u)/2)[:,None]; tip=q[-1]+d[-1]/L[-1]*w1*.9
        p=skia.Path(); a=q+Nn*w; b=(q-Nn*w)[::-1]; p.moveTo(*a[0]); [p.lineTo(*v) for v in a[1:]]; p.quadTo(*tip,*b[0]); [p.lineTo(*v) for v in b[1:]]; p.close(); return p
    for m in (-1,1):
        T=lambda s:[(X+m*(x-X),y,k) for x,y,k in pts(s)]
        parts=[("700,372 760,300 850,236 950,170 1010,90 1000,20",50,20),("846,240 930,250 1000,236 1052,186",34,15),("948,172 1030,150 1090,98 1104,44",32,14),("1006,92 1060,50 1078,-2",24,12),("986,120 940,70 934,14",26,12),("722,340 740,250 716,170 660,128",36,17),("716,176 760,140 772,92",24,12)]
        ps=[tine(T(s),a,b,m) for s,a,b in parts]
        for p in ps: A.line(p,22)
        for p,(s,a,b) in zip(ps,parts):
            A.fill(p,None,grad=(0,0,0,370,[hl,horn,hs],[0,.5,1]))
            A.c.save(); A.c.clipPath(p,skia.ClipOp.kIntersect,True); q=T(s); A.line(A.path([(x+a*.3,y+a*.22,k) for x,y,k in q],closed=False),a*.5,hs,.55); A.line(A.path([(x-a*.26,y-a*.14,k) for x,y,k in q],closed=False),a*.18,'#fff0cf',.6); A.c.restore()
    # ---- ears ----
    for m in (-1,1):
        P=M(m,"462,430 380,392 270,392 190,436 226,500 330,530 440,510"); I=M(m,"440,452 370,426 280,420 226,442 262,484 350,502 430,492")
        A.blob(P,fur if m<0 else mix(fur,sh,.4),fur=[(.4,3,14,34,.5),(3,5.6,16,36,-.5)] if m<0 else [(.8,3,16,36,.5),(3,5.6,14,34,-.5)],paint=lambda p:(A.fill(A.path(I,fur=[(3.4,6.6,26,28,.2)]),'#e9c9b4'),A.fill(A.path([(x,y+20,k) for x,y,k in I]),'#c39782',.7)))
    # ---- the head: a long soft face ----
    H="620,336 512,352 440,420 420,512 444,610 486,690 500,770 540,838 620,862 700,838 740,770 754,690 796,610 820,512 800,420 728,352"
    def head(p):
        A.fill(A.path("716,340 760,440 762,560 720,680 700,780 640,870 860,880 880,340",fur=[(0,4,26,46,.4)]),sh)
        A.coat(p,110,(420,350,820,720),lambda x,y:math.atan2(y-300,(x-X)*.8),46,7,dk,.45,seed=5); A.coat(p,60,(424,350,640,600),lambda x,y:math.atan2(y-300,(x-X)*.8),46,8,hi,.55,seed=9)
        A.fill(A.path("620,372 580,420 570,520 584,640 620,700 656,640 670,520 660,420",fur=[(0,8,14,30,.3)]),lt,.9)
        for m in (-1,1): A.fill(A.path(M(m,"430,600 470,560 520,600 540,700 500,760 440,700"),fur=[(1,4,20,34,.3)]),lt,.8)
    HP=A.blob(H,fur,fur=[(2.2,5,22,48,-.6),(11,13.8,22,48,.6)],paint=head)
    for h,t in ((56,-.5),(86,-.1),(70,.25),(46,.6)): A.whisk([(X+t*50,372),(X+t*80,352-h*.5),(X+t*130,346-h)],30,fur); A.whisk([(X+t*50-11,372),(X+t*80-10,352-h*.5),(X+t*130,346-h)],8)
    # ---- muzzle ----
    Z="620,664 542,676 496,730 490,800 530,856 620,880 710,856 750,800 744,730 698,676"
    A.blob(Z,cream,ink=0,fur=[(0,2.5,18,32,-.2),(7.5,10,18,32,.2)],paint=lambda p:(A.fill(A.path("480,820 560,850 620,838 680,850 770,800 770,900 480,900"),cs),A.coat(p,24,(500,690,740,850),lambda x,y:math.atan2(y-690,x-X),26,6,'#b09a86',.6,seed=7)))
    A.line(A.path("492,752 492,804 530,856 620,880 710,856 748,804 748,752",closed=False),12)
    A.hair([(620,792),(620,812),(620,826)],11); A.hair([(620,824),(584,844),(548,834),(532,814)],12); A.hair([(620,824),(656,844),(692,834),(708,814)],12)
    A.blob("620,690 560,696 540,730 564,772 620,796 676,772 700,730 680,696",'#33222a',ink=8,paint=lambda p:(A.fill(A.path("570,716 606,702 640,702 606,720"),'#94767e',.95),A.fill(A.dot(582,748,15,10),'#0e080b'),A.fill(A.dot(658,748,15,10),'#0e080b')))
    for m in (-1,1):
        for x,y in ((548,800),(530,780),(560,822)): A.fill(A.dot(X+m*(X-x),y,5),D,.8)
    # ---- eyes ----
    for m in (-1,1):
        x=X+m*124; A.c.save(); A.c.clipPath(HP,skia.ClipOp.kIntersect,True); A.fill(A.dot(x+m*26,630,36,20),'#ff9a86',.34,blur=12); A.fill(A.path([(x+m*a,y,0) for a,y in ((-64,530),(-40,462),(20,446),(78,486),(80,560),(30,612),(-40,604))]),lt,.6,blur=8); A.c.restore(); A.eye(x,528,58,m,iris=('#1d120c','#b8742e'),tall=1.14)
        for a,b in ((.96,-.5),(1.06,-.25)): A.whisk([(x+m*58*a,528+58*b),(x+m*58*(a+.3),528+58*(b-.22)),(x+m*58*(a+.56),528+58*(b-.2))],11)
        A.hair([(x-m*44,428),(x+m*8,408),(x+m*58,426)],14,dk)
    # ---- a little snow it brought in with it ----
    r=random.Random(4)
    for x,y,s in ((560,352,9),(590,338,12),(655,344,10),(692,360,7),(474,404,8),(330,404,9),(290,414,6),(900,402,9),(946,410,7),(760,392,8)): A.fill(A.dot(x,y,s*1.3,s),'#ffffff'); A.fill(A.dot(x+2,y+s*.5,s,s*.4),'#bcd0ea',.7)
    A.finish(); return A
if __name__=='__main__': draw().save('reindeer')
