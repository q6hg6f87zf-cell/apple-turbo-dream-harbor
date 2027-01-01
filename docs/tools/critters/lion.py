from ink import *
def draw():
    A=Art(1300,1560,seed=8); D='#2a1712'; A.ink=D; X=600
    fur='#d59a58'; sh='#a86c38'; dk='#7c4a26'; lt='#ecc08a'; hi='#f6d5a2'; cream='#fff3df'; cs='#dcbd98'; night='#2b2358'
    F=lambda P:flip(P,X); M=lambda m,P:pts(P) if m<0 else F(P)
    # ---- moonlight behind it, because it's that sort of cat ----
    pass  # no glow behind it: whatever it's put on does that
    # ---- the tail: as long as the rest of it, and the end's gone to night ----
    T="820,1290 960,1330 1090,1290 1160,1180 1150,1060 1086,990"
    q,_=spline(T,False,24); n=len(q); d=np.gradient(q,axis=0); L=np.hypot(d[:,0],d[:,1]); Nn=np.stack([-d[:,1]/L,d[:,0]/L],1); u=np.linspace(0,1,n); w=(50+10*np.sin(u*3.1)+10*u)[:,None]
    a=[tuple(v)+(0,) for v in (q+Nn*w)[::9]]; b=[tuple(v)+(0,) for v in (q-Nn*w)[::-9]]; tip=q[-1]+d[-1]/L[-1]*64; P=a+[(tip[0],tip[1],0)]+b; na=len(a)
    def tl(p):
        A.coat(p,110,(820,960,1230,1400),lambda x,y:math.atan2(-(x-960),(y-1160))+3.14 if False else (-.1 if y>1260 else -1.45),52,8,dk,.45,seed=2); A.fill(A.path([(x+14,y+34,k) for x,y,k in [(820,1330,0),(960,1372,0),(1110,1330,0),(1200,1200,0),(1190,1060,0),(1250,1060,0),(1250,1460,0),(820,1460,0)]]),sh,.9)
        A.fill(A.path("1060,1150 1120,1120 1260,1150 1260,900 1000,900 1020,1120",fur=[(0,2,-34,34,0),(4,6,20,34,0)]),night); A.fill(A.path("1080,1080 1140,1040 1180,960 1060,940"),'#4c3f92',.9)
        for x,y,s in ((1100,1096,9),(1150,1070,13),(1112,1030,15),(1160,1012,8),(1078,1052,7),(1134,1120,7),(1090,990,9)): A.star(x,y,s*1.5,'#fff3c4')
    A.blob(P,fur,fur=[(na*.55,na+3.5,20,38,-.6)],paint=tl)
    # ---- haunches and back feet ----
    for m in (-1,1):
        P=M(m,"330,960 234,1030 178,1150 190,1290 270,1370 400,1380 460,1260 440,1080"); 
        def pa(p): A.fill(A.path([(x+(56 if m<0 else 30),y+44,k) for x,y,k in P]),sh); A.coat(p,60,(170,960,1030,1380),lambda x,y:1.57+(x-X)/700,48,7,dk,.5,seed=4+m); A.coat(p,26,(190,970,360,1260) if m<0 else (800,970,960,1160),lambda x,y:1.9 if m<0 else 1.3,46,8,hi,.65,seed=9)
        A.blob(P,fur,fur=[(0,3,18,46,-.7)] if m<0 else [(len(P)-4,len(P)-1,18,46,.7)],paint=pa)
        Q=M(m,"150,1400 170,1326 260,1296 356,1310 410,1372 404,1440 330,1462 220,1462 158,1444")
        A.blob(Q,lt,paint=lambda p:A.fill(A.path([(x,y+74,k) for x,y,k in Q]),cs)); 
        for x in (226,290,346): A.hair([(X+m*(X-x),1368),(X+m*(X-x+4),1410),(X+m*(X-x),1456)],11)
    # ---- the chest and the front legs, all one strong shape ----
    B="600,700 458,724 380,830 352,980 372,1130 410,1260 430,1360 600,1390 770,1360 790,1260 828,1130 848,980 820,830 742,724"
    def body(p):
        A.fill(A.path("720,700 770,860 780,1040 740,1240 700,1420 920,1420 920,700",fur=[(0,4,24,46,.4)]),sh)
        A.coat(p,120,(350,760,850,1340),lambda x,y:1.57+(x-X)/900,54,8,dk,.42,seed=2); A.coat(p,60,(350,760,560,1260),lambda x,y:1.57+(x-X)/900,54,8,hi,.6,seed=6)
        c=A.path("470,700 480,860 530,1000 570,1140 600,1260 630,1140 670,1000 720,860 730,700",fur=[(0,4,40,52,.5),(4,8,40,52,-.5)]); A.fill(c,cream); A.c.save(); A.c.clipPath(c,skia.ClipOp.kIntersect,True); A.fill(A.path("660,700 650,900 600,1080 600,1300 800,1300 800,700",fur=[(0,3,26,44,.4)]),cs); A.fill(A.path("430,700 600,880 770,700 770,640 430,640",fur=[(0,2,40,46,0)]),cs); A.c.restore(); A.coat(c,46,(480,820,720,1160),lambda x,y:1.57,62,7,'#c79f74',.55,seed=8)
    A.blob(B,fur,fur=[(.6,3.2,18,48,-.6),(10.8,13.4,18,48,.6)],paint=body)
    for m in (-1,1):
        P=M(m,"452,980 400,1060 386,1180 400,1290 392,1380 590,1390 592,1290 596,1180 588,1090")
        p=A.path(P); A.c.save(); A.c.clipPath(p,skia.ClipOp.kIntersect,True); A.fill(p,fur); A.fill(A.path([(x+(110 if m<0 else 64),y,k) for x,y,k in P],fur=[]),sh); A.coat(p,50,(386,1000,820,1370),lambda x,y:1.57,48,7,dk,.45,seed=12+m); A.coat(p,30,(392,1000,500,1360) if m<0 else (620,1000,700,1360),lambda x,y:1.57,48,8,hi,.65,seed=13); A.c.restore()
        A.line(A.path(M(m,"394,1060 384,1180 400,1290 392,1384"),closed=False),12); A.line(A.path(M(m,"596,1130 598,1200 592,1290 592,1390"),closed=False),11)
        Q=M(m,"356,1440 372,1366 452,1332 540,1342 594,1400 592,1474 520,1506 420,1506 366,1484"); A.blob(Q,lt,paint=lambda p:(A.fill(A.path([(x,y+86,k) for x,y,k in Q]),cs),A.fill(A.path([(x-26,y-60,k) for x,y,k in Q]),hi,.8)),ink=13)
        for x in (424,482,538): A.hair([(X+m*(X-x),1404),(X+m*(X-x+5),1450),(X+m*(X-x),1500)],12)
    # ---- ears ----
    for m in (-1,1):
        P=M(m,"330,300 272,216 262,122 306,72 380,78 440,136 474,226"); I=M(m,"346,276 304,206 300,138 328,110 378,118 418,166 436,230")
        A.blob(P,dk if m<0 else mix(dk,D,.25),fur=[(0,5.4,12,34,-.4 if m<0 else .4)],paint=lambda p:(A.fill(A.path(I,fur=[(4,7,34,26,.3)] if m<0 else [(0,3,34,26,-.3)]),'#f0cfae'),A.fill(A.path([(x-m*26,y+44,k) for x,y,k in I]),'#d98f78',.75)))
        for s in range(5): A.whisk([(X+m*(150+s*17),292-s*6),(X+m*(178+s*16),220-s*4),(X+m*(214+s*10),166+s*4)],17,cream)
    # ---- the head: broad, level, not in any hurry ----
    H="600,150 470,164 360,226 296,330 272,450 288,566 350,660 446,722 600,752 754,722 850,660 912,566 928,450 904,330 840,226 730,164"
    def head(p):
        A.fill(A.path("780,150 850,300 860,460 810,610 690,740 980,780 1000,150",fur=[(0,5,26,48,.4)]),sh)
        A.coat(p,140,(280,160,920,720),lambda x,y:math.atan2(y-250,x-X),46,7,dk,.38,seed=5); A.coat(p,80,(280,160,620,480),lambda x,y:math.atan2(y-150,x-X),46,8,hi,.6,seed=12)
        for m in (-1,1):
            A.fill(A.path(M(m,"268,520 350,500 430,560 470,660 420,760 250,720"),fur=[(1,4,26,40,.3)]),cream if m<0 else mix(cream,cs,.5))
            A.fill(A.path(M(m,"396,330 440,286 520,306 548,350 500,344 440,346"),fur=[(0,3,12,24,.2)]),cream,.95)     # over the eye
            A.hair([(X+m*(X-310),556),(X+m*(X-352),548),(X+m*(X-396),566)],12,dk,.8); A.hair([(X+m*(X-318),606),(X+m*(X-362),600),(X+m*(X-404),614)],11,dk,.7)
        A.fill(A.path("600,170 566,230 560,330 574,420 600,470 626,420 640,330 634,230",fur=[(0,8,12,30,.3)]),mix(fur,dk,.42),.75)
    A.blob(H,fur,fur=[(3.4,7.6,26,52,-.6),(10.4,14.6,26,52,.6),(0.4,1.6,10,40,-.4),(16.4,17.6,10,40,.4)],paint=head)
    # ---- muzzle ----
    Z="600,520 512,518 440,560 426,628 470,690 548,710 600,694 652,710 730,690 774,628 760,560 688,518"
    for m in (-1,1): A.fill(A.path(M(m,"470,516 424,548 402,606 420,664 452,690 440,630 456,572 500,532"),fur=[(0,3,10,26,0)]),'#3b211a',.95)
    A.blob(Z,cream,ink=0,fur=[(0,1,10,26,0)],paint=lambda p:(A.fill(A.path("410,660 500,700 600,674 700,700 800,640 800,740 410,740"),cs),A.coat(p,30,(440,550,760,690),lambda x,y:math.atan2(y-560,x-X),26,6,'#c79f74',.6,seed=7)))
    A.fill(A.path("536,696 600,690 664,696 650,742 600,756 550,742"),cream); A.line(A.path("540,716 558,744 600,756 642,744 660,716",closed=False),9)
    A.hair([(600,612),(600,654),(600,690)],12); A.hair([(600,688),(556,716),(498,706),(466,676)],13); A.hair([(600,688),(644,716),(702,706),(734,676)],13)
    A.blob("600,530 536,532 520,556 548,594 600,622 652,594 680,556 664,532",'#d9786c',ink=10,paint=lambda p:(A.fill(A.path("520,586 560,584 600,596 640,584 700,570 700,640 520,640"),'#a64c4a'),A.fill(A.path("546,548 590,538 620,540 580,554"),'#f6b8a8',.9),A.hair([(600,590),(600,606),(600,622)],6,'#6e2a2c')))
    for m in (-1,1):
        for x,y in ((492,612),(468,636),(506,648),(480,662)): A.fill(A.dot(X+m*(X-x),y,6),D)
        for a,b,c in (((486,610),(360,580),(190,596)),((470,636),(340,640),(176,690)),((492,656),(380,700),(246,778))): A.whisk([(X+m*(X-q[0]),q[1]) for q in (a,b,c)],8,'#fffaf0',.95)
    # ---- eyes: gold, steady, lined in black ----
    for m in (-1,1):
        x=X+m*138; A.hair([(x-m*56,458),(x-m*72,484),(x-m*80,520)],11,'#5a3524',.8); A.eye(x,424,60,m,iris=('#6a3a06','#ffc93a'),tall=1.0,pupil=.66); A.hair([(x-m*74,396),(x-m*20,352),(x+m*40,354),(x+m*88,392)],24); A.fill(A.dot(x+m*70,540,36,18),'#ff9a70',.25,blur=12)
    # ---- a moon on its forehead, and a few stars that never came off ----
    c=skia.Path(); c.addOval(skia.Rect.MakeLTRB(566,214,634,282)); e=skia.Path(); e.addOval(skia.Rect.MakeLTRB(584,204,650,270)); c=skia.Op(c,e,skia.PathOp.kDifference_PathOp); A.fill(c,'#fff3b8',.95,blur=12); A.fill(c,'#fffbe6'); 
    for x,y,s in ((262,1120,15),(300,1062,9),(246,1190,10),(330,1140,8),(286,1230,7),(440,880,9),(412,946,13),(404,1010,7),(938,1108,12),(900,1060,8),(960,1180,8),(790,900,8),(806,970,10)): A.star(x,y,s*1.6,'#fff6cf',.95); A.glow(x,y,s*3.4,'#ffe9a0',.3)
    A.finish(a=.06,b=.16); return A
if __name__=='__main__': draw().save('mountain-lion')
