# באנר חתימה v2 – "דאגת לכולם? עכשיו תורך!" + כפתור קבוע "כנסי לבחור מתנות"
# רקע נקי, והפריים הראשון כבר מציג את כל המסר (Outlook מציג רק את הפריים הראשון).
import math, random, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R='d:/תכנות/giftfair/Gift-Fair-hanukkah/public/hanukkah/'
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__))+'/'
W,H=640,160; S=2; w,h=W*S,H*S
FPS=10; T=3.6; F=int(T*FPS); DUR=round(1000/FPS)
FONT='C:/Users/user1/AppData/Local/Microsoft/Windows/Fonts/FbAhava-Bold.otf'
RED=(214,78,52); BROWN=(150,62,30)

# ---- clean background: soft cream gradient + gentle water band ----
bg=Image.new('RGB',(w,h)); bd=ImageDraw.Draw(bg)
for y in range(h):
    u=y/h; bd.line([(0,y),(w,y)],fill=(int(255-4*u),int(248-14*u),int(238-20*u)))
glow=Image.new('L',(w,h),0); ImageDraw.Draw(glow).ellipse([w*0.62,-h*0.4,w*1.05,h*0.9],fill=110)
bg=Image.composite(Image.new('RGB',(w,h),(255,222,190)),bg,glow.filter(ImageFilter.GaussianBlur(60)))
WY=h*0.80
def water(d,ph):
    for k,(col,amp,off) in enumerate([((250,214,190),0.020,0.0),((244,196,170),0.016,0.045)]):
        pts=[(x,WY+off*h+math.sin(x/w*9+ph+k)*amp*h) for x in range(0,w+8,8)]
        d.polygon(pts+[(w,h),(0,h)],fill=col)

mug={k:Image.open(R+f'assets/mug/{k}.webp').convert('RGBA') for k in ['talk','smile','blink','cheer','love']}
MS=int(h*0.78); RW=int(w*0.28); RH=int(RW*111/600); PW=int(MS*0.38); PH=int(PW*420/430); cx=int(w*0.82)
mugs={k:v.resize((MS,MS)) for k,v in mug.items()}
raftS=Image.open(R+'assets/raft.webp').convert('RGBA').resize((RW,RH))
plateS=Image.open(R+'assets/praline-pyramid.webp').convert('RGBA').resize((PW,PH))
gifts=[Image.open(R+f'assets/gift{i}.webp').convert('RGBA') for i in (1,3)]
giftIcon=gifts[0].resize((int(h*0.17),int(h*0.17*180/165)))

def soft(d,x,y,r,a):
    for k in range(6,0,-1):
        rr=r*k/6; d.ellipse([x-rr,y-rr,x+rr,y+rr],fill=(255,252,246,int(a*(1-k/7)*0.55)))

# ---- per-letter headline animation ----
def glyphs(s,font,fill):
    t=s[::-1]; d=ImageDraw.Draw(Image.new('RGBA',(1,1))); out=[]; gap=font.size*0.28; xs=[]; acc=0
    for ch in t: xs.append(acc); acc+=d.textlength(ch,font=font)+(gap if ch==' ' else 0)
    total=acc; asc,desc=font.getmetrics(); st=int(font.size*0.09)
    for i,ch in enumerate(t):
        if ch==' ': continue
        cw=d.textlength(ch,font=font); pad=st+8; size=(int(cw)+2*pad,asc+desc+2*pad)
        L=Image.new('RGBA',size,(0,0,0,0)); ImageDraw.Draw(L).text((pad,pad),ch,font=font,fill=(255,255,255),stroke_width=st,stroke_fill=(255,255,255))
        top=Image.new('RGBA',size,(0,0,0,0)); ImageDraw.Draw(top).text((pad,pad),ch,font=font,fill=fill)
        out.append(dict(base=L,top=top,cx=xs[i]+cw/2-total/2,order=len(t)-1-i))
    return out
ease=lambda u: 1-(1-u)**3
def back(u,s=2.2): u=u-1; return u*u*((s+1)*u+s)+1
def draw_text(im,G,center,t_in,t_out,now,big=False):
    n=max(g['order'] for g in G)+1; placed=[]
    for g in G:
        u=(now-(t_in+g['order']*0.045))/0.38
        if u<=0: continue
        u=min(u,1); sc=back(u,2.4 if big else 1.8); a=ease(min(1,u*1.6)); dy=(1-ease(u))*h*0.15; rot=(1-ease(u))*(-15 if g['order']%2 else 15)
        v=(now-(t_out+(n-1-g['order'])*0.02))/0.28
        if v>0:
            v=min(v,1); a*=1-v; dy-=ease(v)*h*0.25; sc*=1-0.3*v
        if a<=0.01 or sc<=0.02: continue
        for key in ('base','top'):
            L=g[key]; L2=L.resize((max(1,int(L.width*sc)),max(1,int(L.height*sc))),Image.BICUBIC).rotate(rot,resample=Image.BICUBIC,expand=True)
            if a<1: L2.putalpha(L2.getchannel('A').point(lambda q,a=a:int(q*a)))
            placed.append((key,L2,(int(center[0]+g['cx']-L2.width/2),int(center[1]+dy-L2.height/2))))
    for key in ('base','top'):
        for k,L2,pos in placed:
            if k==key: im.alpha_composite(L2,pos)

fH=ImageFont.truetype(FONT,int(h*0.30)); fB=ImageFont.truetype(FONT,int(h*0.19))
G1=glyphs('דאגת לכולם?',fH,BROWN); G2=glyphs('עכשיו תורך!',fH,RED)
TC=(int(w*0.32),int(h*0.27))
P1_IN,P1_OUT,P2_IN,P2_OUT=0.05,1.45,1.75,3.30

# ---- CTA button (always visible) ----
BC=(w*0.32,h*0.70); BW=w*0.50; BH=h*0.30
def button(im,now):
    pulse=1+0.035*max(0,math.sin(now/T*2*math.pi*2))
    bw,bh=BW*pulse,BH*pulse; x0,y0=BC[0]-bw/2,BC[1]-bh/2
    sh=Image.new('RGBA',im.size,(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([x0,y0+6,x0+bw,y0+bh+6],radius=bh/2,fill=(160,60,30,90))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)))
    d=ImageDraw.Draw(im); d.rounded_rectangle([x0,y0,x0+bw,y0+bh],radius=bh/2,fill=RED)
    t='כנסי לבחור מתנות'[::-1]; tw=d.textlength(t,font=fB)
    gi=giftIcon; gap=h*0.04; aw=bh*0.20
    total=gi.width+gap+tw+gap+aw; xs=BC[0]-total/2
    # arrow (left, reading direction end) – nudges left in a loop
    nud=math.sin(now/T*2*math.pi*4)*h*0.012
    ax=xs+nud; ay=BC[1]
    d.polygon([(ax,ay),(ax+aw,ay-aw*0.8),(ax+aw,ay+aw*0.8)],fill=(255,255,255))
    d.text((xs+aw+gap+tw/2,BC[1]),t,font=fB,fill=(255,255,255),anchor='mm')
    im.alpha_composite(gi,(int(xs+aw+gap+tw+gap),int(BC[1]-gi.height/2)))

frames=[]
for f in range(F):
    now=f/FPS; t=now/T; ph=2*math.pi*t
    im=bg.copy().convert('RGBA'); d=ImageDraw.Draw(im,'RGBA')
    water(d,ph)
    for i,(gx,gy,gs,gp) in enumerate([(0.625,0.10,0.20,0),(0.70,0.07,0.15,2.6)]):
        g=gifts[i].resize((int(h*gs),int(h*gs*180/165))).rotate(math.sin(ph*2+gp)*8,resample=Image.BICUBIC,expand=True)
        im.alpha_composite(g,(int(gx*w-g.width/2),int(gy*h+math.sin(ph*2+gp)*h*0.04)))
    grp=Image.new('RGBA',(int(w*0.40),h),(0,0,0,0)); gw=grp.width; ry=int(h*0.82)
    grp.alpha_composite(raftS,(gw//2-RW//2,ry-RH//2))
    if now<1.3: pose='talk' if int(now*FPS)//2%2==0 else 'smile'
    elif now<1.75: pose='blink' if 1.4<now<1.6 else 'smile'
    elif now<2.6: pose='cheer'
    else: pose='love'
    hop=-math.sin(min(1,max(0,(now-P2_IN)/0.35))*math.pi)*h*0.05
    mx=gw//2-int(RW*0.20)-int(MS*0.478); my=ry-int(MS*0.975)+int(RH*0.05)+int(hop)
    grp.alpha_composite(mugs[pose],(mx,my))
    sd=ImageDraw.Draw(grp,'RGBA'); sx=mx+MS*0.505; sy=my+MS*0.2
    for k in range(3):
        off=(k-1)*MS*0.09
        for j in range(6):
            p=(t*2+k*0.33+j/6)%1; a=math.sin(min(p*1.4,1)*math.pi)*150*(1-p*0.35)
            if a>3: soft(sd,sx+off*(1-p*0.3)+math.sin(p*7+ph*2+k*2.1)*MS*0.045*(0.4+p),sy-p*MS*0.40,MS*(0.04+p*0.07),a)
    grp.alpha_composite(plateS,(gw//2+int(RW*0.31)-PW//2,ry-int(PH*0.9)))
    im.alpha_composite(grp,(cx-gw//2,int(math.sin(ph)*h*0.012)))
    draw_text(im,G1,TC,P1_IN,P1_OUT,now)
    draw_text(im,G2,TC,P2_IN,P2_OUT,now,big=True)
    button(im,now)
    frames.append(im.convert('RGB').resize((W,H),Image.LANCZOS))

# start the loop on a frame where everything is visible (Outlook shows frame 1 only)
start=int(2.7*FPS); frames=frames[start:]+frames[:start]
sheet=Image.new('RGB',(W,H*4),'white')
for k,i in enumerate((0,6,14,22)): sheet.paste(frames[i],(0,H*k))
sheet.save(OUT+'yarid-signature-toreh-v2-preview.png')
pal=frames[0].quantize(colors=128,method=Image.Quantize.MEDIANCUT)
q=[fr.quantize(palette=pal,dither=Image.Dither.NONE) for fr in frames]
q[0].save(OUT+'yarid-signature-toreh-v2.gif',save_all=True,append_images=q[1:],duration=DUR,loop=0,optimize=True,disposal=1)
print('frames',F,'size KB',os.path.getsize(OUT+'yarid-signature-toreh-v2.gif')//1024)
