"""Paint original mangrove sprays, tropical blades, bark, roof and stone for the island."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N = 244
rng = np.random.default_rng(25608)


def tint(base, delta):
    return tuple(np.clip(np.array(base) + delta, 0, 255).astype(int))


def blank():
    return Image.new('RGBA', (N, N), (71, 102, 56, 0))


def pigment(base, rough, coarse):
    cloud = Image.fromarray(rng.integers(0, 256, (12,12), dtype='uint8')).resize((N,N), Image.Resampling.BICUBIC)
    noise = rng.normal(0,rough,(N,N))+(np.asarray(cloud).astype(float)-128)*coarse/128
    return Image.fromarray(np.uint8(np.clip(np.array(base)+noise[:,:,None],0,255))).convert('RGBA')


def mangrove():
    im=blank();p=ImageDraw.Draw(im)
    def line(k):
        return np.array([N*.48+11*np.sin(k*3),N*(1-.93*k)-1])
    p.line([tuple(line(k)) for k in np.linspace(0,1,20)],fill='#a49a5b',width=3)
    for j in range(7):
        t=.10+j*.123
        for sign in [-1,1]:
            start=line(t+(sign+1)*.015)
            size=.62+.39*np.sin(t*2.8)
            tip=start+np.array([sign*(70+18*np.sin(j*12.3))*size,-(45+11*np.cos(j*2.1))*size])
            v=tip-start;w=np.array([-v[1],v[0]])/np.linalg.norm(v)
            edge=[];back=[]
            for u in np.linspace(0,1,16):
                broad=16*size*np.sin(u*np.pi)**.78
                q=start+v*u+np.array([0,-9*np.sin(u*np.pi)])
                edge.append(tuple(q+w*broad));back.append(tuple(q-w*broad*.92))
            col=tint([103,139,73],rng.integers(-17,20))
            p.polygon(edge+back[::-1],fill=col)
            p.polygon([tuple(start)]+back+[tuple(tip)],fill=tint(col,-13))
            p.line([tuple(start),tuple(start+v*.49+[0,-8]),tuple(tip)],fill=tint(col,24),width=1)
            for u in [.27,.43,.59,.73]:
                q=start+v*u+[0,-5]
                for k in [-1,1]:p.line((tuple(q),tuple(q+v*.13+w*9*k)),fill=tint(col,11),width=1)
    return im


def blade(split):
    im=blank();p=ImageDraw.Draw(im)
    def mid(t):return np.array([122+15*np.sin(t*3.7),239-t*233])
    def half(t):return (.95+.05*np.sin(t*13))*((np.sin(np.pi*t))**(.62 if split else .88))*(73 if split else 31)
    for i in range(180):
        t0=i/180;t1=(i+1)/180
        for k in [-1,1]:
            root0=mid(t0);root1=mid(t1)
            wing=.83 if split and int(t0*14)%5==0 and (t0*14)%1<.24 else 1
            ring0=root0+[k*half(t0)*wing,9*np.sin(t0*np.pi)];ring1=root1+[k*half(t1)*wing,9*np.sin(t1*np.pi)]
            tone=int(8*np.sin(t0*18)+13*t0+9*(k>0))
            p.polygon([tuple(root0),tuple(root1),tuple(ring1),tuple(ring0)],fill=tint([79,116,67] if split else [117,148,74],tone))
            if i%4==0:p.line((tuple(root0+[0,5]),tuple(ring0)),fill=tint([90,124,73] if split else [133,155,88],tone))
    p.line([tuple(mid(t)) for t in np.linspace(0,1,30)],fill='#b0b87b',width=3)
    return im


def bark():
    im=pigment([116,101,77],6,20);p=ImageDraw.Draw(im)
    for i in range(110):
        x,y=rng.integers(-16,N,2);length=rng.integers(23,180)
        path=[(int(x+5*np.sin(y*.014+j*.3+i)),int(y+j*8)) for j in range(max(2,length//8))]
        p.line(path,fill=tint([100,85,67],rng.integers(-22,23)),width=int(rng.integers(1,4)))
        p.line([(x+2,y) for x,y in path],fill=tint([137,122,92],rng.integers(-19,20)))
    return im


def palm_roof():
    im=pigment([142,115,77],7,18);p=ImageDraw.Draw(im)
    for y in range(-30,N+20,27):
        for x in range(-17,N+12,2):
            tip=int(y+rng.integers(22,43)+5*np.sin(x*.035))
            v=int(rng.integers(-27,33))
            p.polygon([(x+3,y),(x+11,y),(x+3,tip-3),(x-1,tip)],fill=tint([158,127,81],v))
            p.line((x+6,y+2,x,tip-1),fill=tint([167,138,92],v),width=1)
    return im


def ground():
    im=pigment([157,143,111],9,17);p=ImageDraw.Draw(im)
    for i in range(140):
        x,y=rng.integers(-6,N+3,2);a=rng.random()*6.28;r=rng.integers(2,8)
        u=np.array([np.cos(a),np.sin(a)])*r;v=np.array([-u[1],u[0]])*.41;o=np.array([x,y])
        col=tint([156,139,98],rng.integers(-40,35))
        p.polygon([tuple(o-u),tuple(o-v),tuple(o+u),tuple(o+v)],fill=col)
        p.line((tuple(o-u),tuple(o+u)),fill=tint(col,14))
    return im


def stone():
    im=pigment([133,124,101],10,26);p=ImageDraw.Draw(im)
    for j in range(27):
        x,y=rng.integers(-25,N,2)
        p.line([(int(x+i*7),int(y+i*.7+np.sin(i+j)*2)) for i in range(9)],fill=tint([122,111,90],rng.integers(-16,14)),width=2)
    return im


def landing_plank():
    # Bleached grain runs across the width of the sloping island gangway.
    # A white swatch in the corner also colours plain fittings and crab shells.
    im=pigment([199,178,147],3,8)
    brush=ImageDraw.Draw(im)
    for n in range(100):
        y=rng.uniform(0,N);start=rng.uniform(-40,N-5);end=min(N+1,start+rng.uniform(20,162))
        phase=rng.uniform(0,6.28);amplitude=rng.uniform(.3,1.65)
        points=[(x,y+amplitude*np.sin(x*.028+phase)) for x in np.linspace(start,end,15)]
        brush.line(points,fill=tint([190,168,138],rng.uniform(-28,20)),width=1)
    for x,y in [(47,66),(176,172)]:
        for width in [19,11,4]:
            brush.arc((x-width,y-width*.19,x+width,y+width*.19),175,537,
                      fill=tint([177,154,126],width*.4),width=1)
    brush.rectangle((0,0,37,37),fill='white')
    return im


images=[bark(),mangrove(),blade(True),blade(False),palm_roof(),stone(),ground(),landing_plank()]
atlas=Image.new('RGBA',(1024,512))
for i,im in enumerate(images):
    padded=Image.fromarray(np.pad(np.asarray(im),((6,6),(6,6),(0,0)),mode='edge'))
    atlas.paste(padded,(i%4*256,i//4*256))
atlas.save(Path(__file__).with_name('surfaces')/'island-fringe.webp',quality=88,method=6)
