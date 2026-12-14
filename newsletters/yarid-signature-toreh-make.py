import math, random, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R='d:/תכנות/giftfair/Gift-Fair/public/hanukkah/'
OUT='C:/Users/user1/AppData/Local/Temp/claude/s/667246642808/scratchpad/gif/'
W,H=640,160; S=2; w,h=W*S,H*S
FPS=10; T=3.6; F=int(T*FPS); DUR=round(1000/FPS)
FONT='C:/Users/user1/AppData/Local/Microsoft/Windows/Fonts/FbAhava-Bold.otf'

# ---- background (static) ----
bg0=Image.open(R+'river/w2-bg-wide.webp').convert('RGB')
sky=bg0.crop((0,0,1344,250)).resize((w,int(w*250/1344)))
water=bg0.crop((0,560,1344,768)).resize((w,int(w*208/1344)))
horizon=int(h*0.58)
bg=Image.new('RGB',(w,h)); bg.paste(sky.crop((0,sky.height-horizon,w,sky.height)),(0,0)); bg.paste(water.crop((0,0,w,h-horizon)),(0,horizon))
band=bg.crop((0,horizon-10,w,horizon+10)).filter(ImageFilter.GaussianBlur(5)); bg.paste(band,(0,horizon-10))
veil=Image.new('L',(w,h),0); vd=ImageDraw.Draw(veil)
for x in range(w): vd.line([(x,0),(x,h)],fill=int(max(0,min(1,(w*0.62-x)/(w*0.35)))*160))
bg=Image.composite(Image.new('RGB',(w,h),(255,245,235)),bg,veil.filter(ImageFilter.GaussianBlur(20)))

mug={k:Image.open(R+f'assets/mug/{k}.webp').convert('RGBA') for k in ['talk','smile','blink','cheer','love','wave']}
raft=Image.open(R+'assets/raft.webp').convert('RGBA'); plate=Image.open(R+'assets/praline-pyramid.webp').convert('RGBA')
gifts=[Image.open(R+f'assets/gift{i}.webp').convert('RGBA') for i in (1,2,3)]
MS=int(h*0.80); RW=int(w*0.30); RH=int(RW*111/600); PW=int(MS*0.40); PH=int(PW*420/430); cx=int(w*0.80)
mugs={k:v.resize((MS,MS)) for k,v in mug.items()}; raftS=raft.resize((RW,RH)); plateS=plate.resize((PW,PH))

def soft(d,x,y,r,a):
    for k in range(6,0,-1):
        rr=r*k/6; d.ellipse([x-rr,y-rr,x+rr,y+rr],fill=(255,252,246,int(a*(1-k/7)*0.55)))

# ---- per-letter text engine ----
def glyphs(s,font,fill):
    t=s[::-1]  # RTL: draw reversed string left-to-right
    d=ImageDraw.Draw(Image.new('RGBA',(1,1))); out=[]; x=0
    gap=font.size*0.28
    xs=[];acc=0
    for ch in t: xs.append(acc); acc+=d.textlength(ch,font=font)+(gap if ch==' ' else 0)
    total=acc
    asc,desc=font.getmetrics(); st=int(font.size*0.09)
    for i,ch in enumerate(t):
        cw=d.textlength(ch,font=font); x0=xs[i]
        if ch==' ': continue
        pad=st+8; size=(int(cw)+2*pad,asc+desc+2*pad)
        L=Image.new('RGBA',size,(0,0,0,0)); ImageDraw.Draw(L).text((pad,pad),ch,font=font,fill=(255,255,255),stroke_width=st,stroke_fill=(255,255,255))
        sh=Image.new('RGBA',size,(0,0,0,0)); sh.putalpha(L.getchannel('A').point(lambda v:v*0.35)); sh=sh.filter(ImageFilter.GaussianBlur(4))
        base=Image.new('RGBA',size,(0,0,0,0)); base.alpha_composite(sh,(2,4)); base.alpha_composite(L)   # white outline + shadow
        top=Image.new('RGBA',size,(0,0,0,0)); ImageDraw.Draw(top).text((pad,pad),ch,font=font,fill=fill)  # the letter itself
        order=len(t)-1-i   # reading order: rightmost glyph first
        out.append(dict(base=base,top=top,cx=x0+cw/2-total/2,order=order))
    return out, asc+desc
ease=lambda u: 1-(1-u)**3
def back(u,s=2.2): u=u-1; return u*u*((s+1)*u+s)+1   # easeOutBack overshoot
def draw_text(im,G,lh,center,t_in,t_out,now,big=False,pulse=False):
    n=max(g['order'] for g in G)+1
    placed=[]
    for g in G:
        st=t_in+g['order']*0.045; u=(now-st)/0.38
        if u<=0: continue
        u=min(u,1); sc=back(u, 2.6 if big else 1.8); a=ease(min(1,u*1.6)); dy=(1-ease(u))*h*0.18; rot=(1-ease(u))*(-18 if g['order']%2 else 18)
        if pulse and u>=1: sc*=1+0.06*max(0,math.sin((now-t_in-0.6)*2*math.pi*1.4))
        if t_out is not None:
            v=(now-(t_out+(n-1-g['order'])*0.02))/0.28
            if v>0:
                v=min(v,1); a*=1-v; dy-=ease(v)*h*0.35; sc*=1-0.3*v; rot+=v*25*(1 if g['order']%2 else -1)
        if a<=0.01 or sc<=0.02: continue
        for key in ('base','top'):
            L=g[key]; L2=L.resize((max(1,int(L.width*sc)),max(1,int(L.height*sc))),Image.BICUBIC).rotate(rot,resample=Image.BICUBIC,expand=True)
            if a<1: L2.putalpha(L2.getchannel('A').point(lambda v,a=a:int(v*a)))
            placed.append((key,L2,(int(center[0]+g['cx']-L2.width/2),int(center[1]+dy-L2.height/2))))
    for key in ('base','top'):
        for k,L2,pos in placed:
            if k==key: im.alpha_composite(L2,pos)

f1=ImageFont.truetype(FONT,int(h*0.36)); f2=ImageFont.truetype(FONT,int(h*0.44))
G1,lh1=glyphs('דאגת לכולם?',f1,(150,62,30)); G2,lh2=glyphs('עכשיו תורך!',f2,(214,78,52))
TC=(int(w*0.28),int(h*0.48))
P1_IN,P1_OUT,P2_IN,P2_OUT=0.05,1.45,1.75,3.25

random.seed(3)
spark=[(random.uniform(0.05,0.62)*w, random.uniform(0.64,0.95)*h, random.random()*6.28) for _ in range(8)]
burst=[(random.uniform(0,6.28),random.uniform(0.6,1.0),random.choice([(255,214,90),(255,150,120),(255,255,255)])) for _ in range(16)]
frames=[]
for f in range(F):
    now=f/FPS; t=now/T; ph=2*math.pi*t
    im=bg.copy().convert('RGBA'); d=ImageDraw.Draw(im,'RGBA')

    for i,(gx,gy,gs,gp) in enumerate([(0.60,0.34,0.25,0),(0.535,0.06,0.20,2.1),(0.655,0.02,0.17,4.2)]):
        g=gifts[i].resize((int(h*gs),int(h*gs*180/165))).rotate(math.sin(ph*2+gp)*10,resample=Image.BICUBIC,expand=True)
        im.alpha_composite(g,(int(gx*w-g.width/2),int(gy*h+math.sin(ph*2+gp)*h*0.05)))
    # burst of sparkles behind "your turn"
    bu=(now-P2_IN-0.15)/0.7
    if 0<bu<1:
        for (an,sp,col) in burst:
            rr=ease(bu)*h*0.55*sp; x=TC[0]+math.cos(an)*rr*1.6; y=TC[1]+math.sin(an)*rr; s=(1-bu)*h*0.035
            d.polygon([(x,y-s),(x+s*0.3,y-s*0.3),(x+s,y),(x+s*0.3,y+s*0.3),(x,y+s),(x-s*0.3,y+s*0.3),(x-s,y),(x-s*0.3,y-s*0.3)],fill=col+(int(255*(1-bu)),))
    # raft group
    grp=Image.new('RGBA',(int(w*0.42),h),(0,0,0,0)); gw=grp.width; ry=int(h*0.80)
    grp.alpha_composite(raftS,(gw//2-RW//2,ry-RH//2))
    if now<1.3: pose='talk' if int(now*FPS)//2%2==0 else 'smile'
    elif now<1.75: pose='blink' if 1.4<now<1.6 else 'smile'
    elif now<2.6: pose='cheer'
    else: pose='love'
    hop=-math.sin(min(1,max(0,(now-P2_IN)/0.35))*math.pi)*h*0.06
    mx=gw//2-int(RW*0.20)-int(MS*0.478); my=ry-int(MS*0.975)+int(RH*0.05)+int(hop)
    grp.alpha_composite(mugs[pose],(mx,my))
    sd=ImageDraw.Draw(grp,'RGBA'); sx=mx+MS*0.505; sy=my+MS*0.2
    for k in range(3):
        off=(k-1)*MS*0.09
        for j in range(7):
            p=(t*2+k*0.33+j/7)%1; yy=sy-p*MS*0.42; xx=sx+off*(1-p*0.3)+math.sin(p*7+ph*2+k*2.1)*MS*0.045*(0.4+p)
            a=math.sin(min(p*1.4,1)*math.pi)*170*(1-p*0.35)
            if a>3: soft(sd,xx,yy,MS*(0.04+p*0.07),a)
    grp.alpha_composite(plateS,(gw//2+int(RW*0.31)-PW//2,ry-int(PH*0.9)))
    
    im.alpha_composite(grp,(cx-gw//2,0))
    draw_text(im,G1,lh1,TC,P1_IN,P1_OUT,now)
    draw_text(im,G2,lh2,TC,P2_IN,P2_OUT,now,big=True,pulse=True)
    frames.append(im.convert('RGB').resize((W,H),Image.LANCZOS))
for i in (7,13,18,25,32): frames[i].save(OUT+f'p{i}.png')
pal=frames[25].quantize(colors=128,method=Image.Quantize.MEDIANCUT)
q=[fr.quantize(palette=pal,dither=Image.Dither.NONE) for fr in frames]
q[0].save(OUT+'yarid-signature-2.gif',save_all=True,append_images=q[1:],duration=DUR,loop=0,optimize=True,disposal=1)
print('frames',F,'size KB',os.path.getsize(OUT+'yarid-signature-2.gif')//1024)
