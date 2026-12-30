"""Paint the watershed farm's original, shared reed, masonry, wood and roof atlas."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

S = 244
rng = np.random.default_rng(294811)


def base(rgb, grain=6, mottling=13):
    broad = Image.fromarray(rng.integers(0, 255, (13, 13), dtype=np.uint8))
    broad = np.asarray(broad.resize((S, S), Image.Resampling.BICUBIC), dtype=float)
    value = (broad - 127) * (mottling / 85) + rng.normal(0, grain, (S, S))
    return Image.fromarray(np.uint8(np.clip(np.asarray(rgb) + value[..., None], 0, 255)))


def tone(rgb, variation):
    return tuple(np.clip(np.asarray(rgb) + variation, 0, 255).astype(int))


def straw():
    image = base([159, 130, 82], 6, 22)
    pen = ImageDraw.Draw(image)
    for course in range(-2, 9):
        for i in range(400):
            x = int(rng.integers(-4, S+4))
            y = int(course*32 + 8*np.sin(x/66+course) + rng.normal(0, 5))
            length = int(rng.integers(12, 43))
            sway = int(3*np.sin(x/39+course) + rng.normal(0, .8))
            pen.line((x, y, x+sway, y+length), fill=tone([151, 124, 80], rng.integers(-43, 46)), width=1)
            if i % 3 == 0:
                pen.point((x+sway, y+length), fill=(194, 165, 112))
    return image


def boards():
    image = base([121, 87, 58], 7, 16)
    p = ImageDraw.Draw(image)
    for i in range(9):
        x = int(i*S/8)
        p.line((x, 0, x, S), fill=(61, 45, 36), width=2)
        p.line((x+2, 0, x+2, S), fill=(160, 123, 83))
    for i in range(230):
        x, y = rng.integers(-8, S, 2)
        v = rng.integers(-22, 31)
        p.line([(x+int(1.6*np.sin(k*.25+x)), y+k*8) for k in range(int(rng.integers(2, 11)))],
               fill=tone([120, 86, 59], v))
    for i in range(8):
        x, y = int(i*S/8+12), int(rng.integers(20, S-20))
        p.arc((x-3,y-13,x+4,y+14), 100, 400, fill=(84, 59, 41))
    return image


def stone():
    image = base([90, 84, 72], 5, 8)
    p = ImageDraw.Draw(image)
    for row in range(-1, 6):
        x = -60 - row % 2*20
        y = row*48
        while x < S:
            w = int(rng.integers(37, 78))
            t = int(rng.integers(-3, 4))
            shape = [(x+4,y+7+t),(x+w*.48,y+3),(x+w-8,y+4+t),(x+w-2,y+16),(x+w-6,y+40+t),(x+w*.55,y+46),(x+6,y+42),(x+2,y+24)]
            color = tone([143, 136, 114], rng.integers(-23, 21))
            p.polygon(shape, fill=color)
            p.line(shape[:3], fill=tone(color, 17), width=2)
            p.line(shape[4:7], fill=tone(color, -23), width=3)
            for _ in range(w*2):
                sx, sy = x+rng.integers(7, w-7), y+rng.integers(12, 37)
                p.point((sx,sy), fill=tone(color,rng.integers(-14,17)))
            x += w
    return image


def roof(red):
    image = base([143, 91, 66] if red else [92, 105, 108], 6, 16)
    p = ImageDraw.Draw(image)
    rgb = [149,92,65] if red else [100,108,107]
    for r in range(-1, 8):
        for i in range(-1, 9):
            x, y = i*33+(r%2)*16, r*38
            t = int(rng.integers(-4, 4))
            col = tone(rgb,rng.integers(-19,19))
            shape=[(x,y-7),(x+31,y-6),(x+31,y+29+t),(x+25,y+33+t),(x+8,y+34+t),(x+1,y+30)]
            p.polygon(shape,fill=col)
            p.line(shape[2:],fill=tone(col,-25),width=2)
            p.line((x+3,y-3,x+3,y+29),fill=tone(col,11))
            for _ in range(59):
                xx=x+rng.integers(4,28); yy=y+rng.integers(0,28)
                p.point((xx,yy),fill=tone(col,rng.integers(-12,14)))
    return image


def reedmat():
    image=base([153,129,89],4,5);p=ImageDraw.Draw(image)
    for y in range(0,S,5):
        for x in range(0,S,8):
            if (x//8+y//5)%2:
                p.line((x,y+1,x+7,y+1),fill=tone([168,144,103],rng.integers(-8,8)),width=2)
            else:
                p.line((x+2,y-1,x+2,y+4),fill=(114,95,68),width=2)
    return image


def paint():
    imgs=[straw(), boards(), stone(), roof(False), base([212,192,155],5,16),
          roof(True), reedmat(), Image.new('RGB',(S,S),'white')]
    atlas=Image.new('RGB',(1024,512))
    for i,img in enumerate(imgs):
        # Duplicate edges into the gutters so adjacent materials never leak through mipmaps.
        atlas.paste(Image.fromarray(np.pad(np.asarray(img),((6,6),(6,6),(0,0)),mode='edge')),
                    (i%4*256,i//4*256))
    atlas.save(Path(__file__).with_name('surfaces')/'farm-craft.webp',quality=87,method=6)


if __name__=='__main__':
    paint()
