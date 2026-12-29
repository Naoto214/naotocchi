"""Original lateral skin studies for the four species on the market's stock cards.

Tiles wrap over the two flanks of the corresponding 3D bodies. No directed
light is painted into the pigment: room windows and lanterns supply the sheen.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

w, h = 128, 80
atlas = Image.new('RGB', (w*2, h*2))
u, v = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)) # nose to tail, back to belly
species = [('#345961','#9fb5a7','#ddd8b7'),('#523e36','#b07457','#d6aa82'),
           ('#846a59','#bba08d','#ead7bc'),('#355360','#a1b4ae','#dadac8')]
def rgb(ink): return np.array(tuple(bytes.fromhex(ink[1:])))
def blend(a,b,f):return a*(1-f[...,None])+b*f[...,None]
rng=np.random.default_rng(5734)
for k,(back,flank,belly) in enumerate(species):
 image=blend(rgb(back),rgb(flank),np.clip((v+.1)*1.75,0,1));image=blend(image,rgb(belly),np.clip((v-.44)*2.0,0,1))
 # Each clump of pigment follows the actual anatomy, ahead of the tail stalk.
 noise=rng.normal(0,1.7,(h,w));spine=np.sin(u*38+np.sin(v*7.5)*2)*np.cos(u*10-v*2)
 if k==1:noise+=27*spine*(1-v)**1.35 + 9*np.sin(17*u+16*v)*np.cos(14*v)
 if k==2:noise+=9*np.sin(u*13+v*19)*np.cos(u*23-v*8)+rng.normal(0,6,(h,w))
 if k==3:noise+=7*spine*np.clip(1.2-2*v,0,1)
 image+=noise[...,None];tile=Image.fromarray(np.uint8(np.clip(image,0,255)));ink=ImageDraw.Draw(tile,'RGBA')
 if k!=2:
  for j in range(5,36):
   for i in range(7,46):
    x=3*i+(j%2)*1.5;y=2.3*j+.65*np.sin(i*.44)
    ink.arc([x,y,x+5,y+3.7],285,412,fill=(247,234,199,50 if k!=1 else 32),width=1)
  # Gill operculum, lateral line and a translucent pectoral membrane.
  gill=[(28,13),(34,21),(38,36),(34,51),(29,60)]
  ink.line(gill,fill=(50,63,56,168),width=2);ink.line([(x+2,y) for x,y in gill],fill=(232,213,164,133),width=1)
  lateral=[(x,38+int(5*np.sin((x-32)/40))) for x in range(38,122)]
  ink.line(lateral,fill=(222,214,165,164) if k==0 else (72,93,84,125),width=2 if k==0 else 1)
  ink.polygon([(39,41),(60,49),(50,54)],fill=(109,111,78,180));ink.line([(39,42),(59,49)],fill=(201,191,138,185),width=1)
  ink.line([(2,45),(10,47),(18,45)],fill=(44,46,39,200),width=2)
  if k==3:
   for i in range(22):
    x=int(rng.uniform(40,120));y=int(rng.uniform(10,36));ink.ellipse((x,y,x+2,y+1),fill=(53,75,73,148))
 else:
  for j in range(590):
   x=int(rng.random()*127);y=int(rng.random()*79);ink.point((x,y),fill=(85,60,70,123))
  ink.line([(x,14+int(3*np.sin(x/24))) for x in range(20,102)],fill=(190,163,141,131),width=2)
 # Narrow reserved stripe for fin membranes with radiating translucent rays.
 ink.rectangle((0,73,w-1,h-1), fill=tuple(int(x*.76) for x in rgb(flank)))
 for i in range(0,w,8):ink.line((i,79,i+4,73),fill=(229,215,169,120),width=1)
 atlas.paste(tile,((k%2)*w,(k//2)*h))
atlas.save(Path(sys.argv[1]),quality=92,method=6)
