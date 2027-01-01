# the small square one: head and shoulders, the way the others are cropped
from PIL import Image
W='public/critters/'
for n in ('beaver','platypus','reindeer','mountain-lion'):
    b=Image.open(f'/tmp/critters/{n}-big.png'); im=Image.open(f'/tmp/critters/{n}.png'); im.save(W+n+'.webp',quality=90,method=6)
    w,h=b.size
    if n=='reindeer': s=int(h*.66); x0=w//2-s//2; y0=int(h*.0)
    elif n=='beaver': s=int(h*.6); x0=int(w*.425)-s//2; y0=-int(s*.02)
    elif n=='platypus': s=int(h*.58); x0=int(w*.395)-s//2; y0=-int(s*.02)
    else: s=int(h*.6); x0=int(w*.445)-s//2; y0=-int(s*.01)
    c=Image.new('RGBA',(s,s),(0,0,0,0)); c.paste(b,(-x0,-y0)); c.resize((160,160),Image.LANCZOS).save(W+'face/'+n+'.webp',quality=90,method=6)
