"""Bake four original botanical sprays. R is tissue value, G the curled midrib, B coverage.

Run with Python and Pillow. Both LODs and the sun pass sample the same atlas.
The pale strokes follow each leaf's bent midrib rather than a tiled noise field.
"""
from math import cos, pi, sin, hypot
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

SIZE = (256,128)
SAMPLES = 3

def bake(palm, variant):
    rng = Random(47 + variant + 10 * palm)
    w,h = SIZE
    pic = Image.new('RGB', (w*SAMPLES,h*SAMPLES), (139,120,0))
    pen = ImageDraw.Draw(pic)
    def pixels(points): return [(round(x*w*SAMPLES), round(y*h*SAMPLES)) for x,y in points]
    def stroke(points, tone, width): pen.line(pixels(points), fill=tone, width=max(1,round(width*SAMPLES)))
    def outline(points,tone): pen.polygon(pixels(points), fill=tone)
    def stem(t): return .51 + .024*sin(t*4.1+variant)*sin(pi*t)
    for side in (-1,1):
        count=22 if palm else 6
        for n in range(count):
            t=.051 + .80*(n+.2+rng.uniform(-.08,.09))/count
            if side==1:t+=.31/count
            scale=sin(pi*(.12+.83*t))**(.48 if palm else .53)
            length=scale*rng.uniform(.72,.93)
            dx=(.131 if palm else .157)*length*(1.26+.36*t)
            dy=(.428 if palm else .464)*length*side
            width=(.0102 if palm else .038)*rng.uniform(.76,1.2)*(scale**.63)
            lift=rng.uniform(.04,.12)*side
            lean=rng.uniform(-.032,.029)
            def centre(s):return (t+dx*s+lean*sin(pi*s),stem(t)+dy*s+lift*sin(pi*s))
            # Express the blade width perpendicular to its midrib in physical tile pixels.
            vx,vy=dx*w,dy*h; mag=hypot(vx,vy)
            nx,ny=-vy/mag,vx/mag*w/h
            def point(s,edge):
                x,y=centre(s);wide=width*(sin(pi*s)**(.56 if palm else .75))*edge
                return (x+nx*wide,y+ny*wide)
            u=(0,.15,.34,.56,.79,.92,1)
            base=rng.randrange(130,173); light=(base+22,165,255);dark=(base-16,94,255)
            for e,col in [(-1,dark),(1,light)]:outline([point(v,0) for v in u]+[point(v,e) for v in reversed(u)],col)
            stroke([point(v,0) for v in u],(base+35,194,255),.52 if palm else .81)
            if not palm:
                for v in (.28,.47,.68):
                    for e in (-1,1):stroke([point(v,0),point(v+.105,e*.76)],(base+9,150,255),.44)
    stroke([(i/64,stem(i/64)) for i in range(65)],(167,142,255),1.55 if palm else 1.82)
    return pic.resize(SIZE,Image.Resampling.LANCZOS)

if __name__=='__main__':
    atlas=Image.new('RGB',(2*SIZE[0],2*SIZE[1]));
    for i in range(4):atlas.paste(bake(i<2,i%2),((i%2)*SIZE[0],(i//2)*SIZE[1]))
    atlas.resize((384,192),Image.Resampling.LANCZOS).save(Path(__file__).parent/'surfaces'/'strand-canopy.webp',quality=88,method=6)
