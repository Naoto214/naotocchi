"""Paint a forked oak shoot and a birch spray into the two halves of an RGBA atlas."""
from pathlib import Path
from math import sin, cos, pi, hypot
from random import Random

from PIL import Image, ImageDraw

S = 384
atlas = Image.new('RGBA', (2*S, S))
draw = ImageDraw.Draw(atlas)
rng = Random(46035)


def spray(species):
    """U follows the twig; V is the crosswise direction."""
    def pt(p):
        return (round((species+p[0])*S), round((1-p[1])*S))

    def stem(a, b, width):
        draw.line([pt(a), pt(b)], fill=(134, 121, 76, 255), width=max(1, round(width*S)))

    def blade(base, tip, width):
        dx, dy = tip[0]-base[0], tip[1]-base[1]
        length = hypot(dx, dy)
        nx, ny = -dy/length, dx/length
        # Tiny differences between neighboring leaves survive filtering at walking range.
        lift = rng.randrange(-14, 25)
        ends = [(178+lift, 190+lift, 146+lift), (157+lift, 172+lift, 127+lift)]
        def vertex(t, side, inset=1):
            span = sin(pi*t)**(.80 if species else .66)
            if species:
                span *= (1.21-.42*t)*(.89+.11*cos(24*pi*t))
            else:
                span *= (.61+.39*t)*(.84+.16*cos(10*pi*t+1.15))
            bend = length*.10*sin(pi*t)
            w = bend+side*width*span*inset
            return (base[0]+dx*t+nx*w, base[1]+dy*t+ny*w)
        mid = [pt(vertex(i/18,0)) for i in range(19)]
        for side, colour in zip((-1,1), ends):
            draw.polygon(mid + [pt(vertex(i/48,side)) for i in range(48,-1,-1)],
                         fill=(*colour,255))
            for t in (.22,.36,.50,.64,.76):
                draw.line([pt(vertex(t,0)),pt(vertex(t+.12,side,.87))],
                          fill=(184+lift,191+lift,138+lift,255), width=1)
        draw.line(mid, fill=(193+lift,197+lift,147+lift,255), width=1)

    origin=(.018,.5)
    for side in (-1,1):
        for idx,x in enumerate((.18,.36,.53,.70)):
            r=.29*(1-.65*x)
            a=(x-.09,.5+.045*sin(4*x))
            b=(x+.09, a[1]+side*(.12+r*.48))
            stem(a,b,.009)
            blade(b,(min(.965,x+.23),b[1]+side*r*.59),r*(.39 if species else .43))
            near=(a[0]*.35+b[0]*.65,a[1]*.35+b[1]*.65)
            blade(near,(near[0]+.17,near[1]+side*.025),r*.27)
            blade(near,(near[0]+.03,near[1]+side*r*.78),r*.33)
    mid=(.55,.53)
    stem(origin,mid,.012);stem(mid,(.87,.49),.009)
    blade((.77,.50),(.987,.49),.055)


spray(0);spray(1)
out=Path(__file__).parent/'surfaces'/'woodland-sprays.webp'
atlas.resize((512,256),Image.Resampling.LANCZOS).save(out,lossless=True,method=6)
