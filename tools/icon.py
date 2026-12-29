from PIL import Image, ImageDraw
W=1024; im=Image.new('RGB',(W,W),'#24364f'); d=ImageDraw.Draw(im)
def ln(p,c,w):
    d.line(p,fill=c,width=w,joint='curve')
    for x,y in (p[0],p[-1]): d.ellipse([x-w/2,y-w/2,x+w/2,y+w/2],fill=c)
d.rectangle([0,232,W,284],fill='#d9a55f')
for i in range(3):
    x=190+i*322
    d.arc([x-86,170,x+86,342],180,360,fill='#e8436b',width=72)
    ln([(x-50,256),(x-50,400)],'#e8436b',72); ln([(x+50,256),(x+50,400)],'#e8436b',72)
for j,c in enumerate(['#e8436b','#f0c25a','#e8436b']):
    for i in range(-1,5):
        x=190+i*161*1.0-0; y=420+j*190
        ln([(x-58,y),(x-14,y+165)],c,66); ln([(x+58,y),(x+14,y+165)],c,66)
for s in (180,192,512): im.resize((s,s),Image.LANCZOS).save(f'icons/{s}.png')
