import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R='d:/תכנות/giftfair/Gift-Fair/public/hanukkah/'
OUT='C:/Users/user1/AppData/Local/Temp/claude/s/667246642808/scratchpad/gif/'
W,H=640,160; S=2  # render at 2x then downscale
w,h=W*S,H*S
F=18; DUR=110
FONT='C:/Users/user1/AppData/Local/Microsoft/Windows/Fonts/FbAhava-Bold.otf'
heb=lambda t: t[::-1]

# background: sunset sky (no donut hills) + water
bg0=Image.open(R+'river/w2-bg-wide.webp').convert('RGB')   # 1344x768
sky=bg0.crop((0,0,1344,250)).resize((w,int(w*250/1344)))
water=bg0.crop((0,560,1344,768)).resize((w,int(w*208/1344)))
horizon=int(h*0.58)
bg=Image.new('RGB',(w,h))
bg.paste(sky.crop((0,sky.height-horizon,w,sky.height)),(0,0))
bg.paste(water.crop((0,0,w,h-horizon)),(0,horizon))
# soften the seam
band=bg.crop((0,horizon-10,w,horizon+10)).filter(ImageFilter.GaussianBlur(5)); bg.paste(band,(0,horizon-10))
# soft light veil on the left so text reads well
veil=Image.new('L',(w,h),0); vd=ImageDraw.Draw(veil)
for x in range(w):
    a=int(max(0,min(1,(w*0.62-x)/(w*0.35)))*150); vd.line([(x,0),(x,h)],fill=a)
bg=Image.composite(Image.new('RGB',(w,h),(255,245,235)),bg,veil.filter(ImageFilter.GaussianBlur(20)))

mug={k:Image.open(R+f'assets/mug/{k}.webp').convert('RGBA') for k in ['wave','blink','cheer']}
raft=Image.open(R+'assets/raft.webp').convert('RGBA')
plate=Image.open(R+'assets/praline-pyramid.webp').convert('RGBA')
gifts=[Image.open(R+f'assets/gift{i}.webp').convert('RGBA') for i in (1,2,3,4)]

MS=int(h*0.80)   # mug image size
RW=int(w*0.30); RH=int(RW*111/600)
PW=int(MS*0.40); PH=int(PW*420/430)
cx=int(w*0.80)   # raft centre (right side, Hebrew start)

def soft(d,x,y,r,a):
    # soft white puff
    for k in range(6,0,-1):
        rr=r*k/6; aa=int(a*(1-k/7)*0.55)
        d.ellipse([x-rr,y-rr,x+rr,y+rr],fill=(255,252,246,aa))

title=ImageFont.truetype(FONT,int(h*0.30)); sub=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',int(h*0.105))
def text(im,s,font,xr,y,fill,stroke):
    d=ImageDraw.Draw(im); t=heb(s)
    tw=d.textlength(t,font=font); d.text((xr-tw,y),t,font=font,fill=fill,stroke_width=stroke,stroke_fill=(255,255,255))

random.seed(3)
spark=[(random.uniform(0.05,0.62)*w, random.uniform(0.62,0.95)*h, random.random()*6.28) for _ in range(14)]
frames=[]
for f in range(F):
    t=f/F; ph=2*math.pi*t
    im=bg.copy().convert('RGBA'); d=ImageDraw.Draw(im,'RGBA')
    for (x,y,p) in spark:  # water glints
        a=max(0,math.sin(ph*2+p)); r=3*S*a
        if r>0.5: d.ellipse([x-r,y-r*0.5,x+r,y+r*0.5],fill=(255,240,200,int(200*a)))
    bob=math.sin(ph)*h*0.025; tilt=math.sin(ph)*2.0
    # floating gifts (left of the mug)
    for i,(gx,gy,gs,gp) in enumerate([(0.60,0.34,0.25,0),(0.535,0.08,0.20,2.1),(0.655,0.02,0.17,4.2)]):
        g=gifts[i].resize((int(h*gs),int(h*gs*180/165)))
        g=g.rotate(math.sin(ph+gp)*10,resample=Image.BICUBIC,expand=True)
        yy=gy*h+math.sin(ph+gp)*h*0.05
        im.alpha_composite(g,(int(gx*w-g.width/2),int(yy)))
    # raft group
    grp=Image.new('RGBA',(int(w*0.42),h),(0,0,0,0)); gw=grp.width
    ry=int(h*0.80)
    grp.alpha_composite(raft.resize((RW,RH)),(gw//2-RW//2,ry-RH//2))
    pose='blink' if f in (10,11) else ('cheer' if 14<=f<=16 else 'wave')
    m=mug[pose].resize((MS,MS))
    mx=gw//2-int(RW*0.20)-int(MS*0.478); my=ry-int(MS*0.975)+int(RH*0.05)
    grp.alpha_composite(m,(mx,my))
    # steam from the coffee
    sd=ImageDraw.Draw(grp,'RGBA')
    sx=mx+MS*0.505; sy=my+MS*0.2
    for k in range(3):
        off=(k-1)*MS*0.09
        for j in range(7):
            p=(t*1.0+k*0.33+j/7)%1
            yy=sy-p*MS*0.42; xx=sx+off*(1-p*0.3)+math.sin(p*7+ph+k*2.1)*MS*0.045*(0.4+p)
            r=MS*(0.04+p*0.07); a=math.sin(min(p*1.4,1)*math.pi)*170*(1-p*0.35)
            if a>3: soft(sd,xx,yy,r,a)
    grp.alpha_composite(plate.resize((PW,PH)),(gw//2+int(RW*0.31)-PW//2,ry-int(PH*0.9)))
    grp=grp.rotate(tilt,resample=Image.BICUBIC,center=(gw//2,ry))
    im.alpha_composite(grp,(cx-gw//2,int(bob)))
    # text (left side)
    text(im,'יריד המתנות',title,int(w*0.48),int(h*0.12),(150,62,30),5*S//2)
    text(im,'רגע של פינוק – לחצי, שחקי ובחרי מתנות',sub,int(w*0.48),int(h*0.55),(120,70,40),3*S//2)
    frames.append(im.convert('RGB').resize((W,H),Image.LANCZOS))
frames[0].save(OUT+'preview.png'); frames[15].save(OUT+'preview19.png')
pal=frames[15].quantize(colors=160,method=Image.Quantize.MEDIANCUT)
q=[fr.quantize(palette=pal,dither=Image.Dither.NONE) for fr in frames]
q[0].save(OUT+'yarid-signature.gif',save_all=True,append_images=q[1:],duration=DUR,loop=0,optimize=True,disposal=1)
import os; print('size KB',os.path.getsize(OUT+'yarid-signature.gif')//1024)
