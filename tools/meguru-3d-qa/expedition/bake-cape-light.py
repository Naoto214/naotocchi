"""Bake two data textures from the renderer's actual triangles using Blender BVH.

Run in the project root with Python, Pillow, Node and Blender installed. The
first texture follows indexed triangle corners; the second gives the occupied height interval along each
vertical sounding and the measured distance from the rock/water contact. No Blender scene or ray tracing ships.
"""
from pathlib import Path
import math, subprocess, sys, tempfile

HERE = Path(__file__).resolve().parent
ROCK = HERE.parents[2] / 'art/coast/surfaces'
# World X/Y/Z along span, height, depth respectively. The northern cliff
# runs down the coast, so its span is Z and its depth is X.
BOXES = [(0, 2, -850, 350, -80, 560, -4740, -3920),
         (2, 0, -8840, -6740, -80, 560, -995, 480)]
SPAN, TALL = 256, 128


def blender_bake(work):
    import numpy as np
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    source = np.fromfile(work/'cape.f32', dtype='<f4').reshape(-1, 3)
    points, first_corner, ids = np.unique(source, axis=0, return_index=True, return_inverse=True)
    tris = ids.reshape(-1, 3).tolist()
    tree = BVHTree.FromPolygons(points.tolist(), tris, all_triangles=True)
    directions = []
    for i in range(38):
        y = (i+.5)/38
        angle = 2.39996323*i
        radius = math.sqrt(1-y*y)
        directions.append(Vector((math.cos(angle)*radius,y,math.sin(angle)*radius)))
    # Survey low sunset from several points on a soft disc, not a time-locked
    # painted shadow. Its visibility will only be used in the evening shader.
    sunset = [Vector((-.835+.054*math.cos(i),.077+.03*math.sin(i),.545+.064*math.sin(i))).normalized() for i in range(5)]

    def visible(point, direction, reach):
        length = tree.ray_cast(point+direction*2.4, direction, reach)[3]
        return 1 if length is None else min(1, length/reach)**.78

    light = np.empty((len(points),3), dtype=np.uint8)
    for i,pt in enumerate(points):
        point = Vector(pt)
        ray = [visible(point,d,315.) for d in directions]
        # Elevation weighting gives the open overhead sky and the grazing
        # blue horizon separate responses. Fill from the sea remains dynamic.
        high = sum(v*d.y for v,d in zip(ray,directions))/sum(d.y for d in directions)
        low = sum(v*(1-d.y) for v,d in zip(ray,directions))/sum(1-d.y for d in directions)
        west = sum(visible(point,d,650.) for d in sunset)/len(sunset)
        light[i] = np.rint(255*np.array([high,low,west]))
    height = (len(points)+255)//256
    pixels = np.zeros((height*256,3), dtype=np.uint8)
    # Match the first corner encountered by the runtime. The render mesh can
    # keep hard edges and dynamic culling indices without duplicating the bake.
    pixels[:len(points)] = light[np.argsort(first_corner)]
    (work/'irradiance.rgb').write_bytes(pixels.tobytes())
    print('Irradiance range', light.min(axis=0), light.max(axis=0),'unique samples',len(points), flush=True)

    field = np.zeros((2*TALL,SPAN,4), dtype=np.uint8)
    up=Vector((0,1,0))
    for tile,(span,depth,left,right,bottom,top,near,far) in enumerate(BOXES):
        image=field[tile*TALL:(tile+1)*TALL]
        # Outside a rock, store an empty interval (floor above ceiling).
        image[:,:,0]=255;image[:,:,3]=255
        edge=np.full((TALL,SPAN),75.)
        for row in range(TALL):
            for col in range(SPAN):
                p=Vector((0,0,0));p[span]=left+(col+.5)*(right-left)/SPAN;p[depth]=near+(row+.5)*(far-near)/TALL
                p.y=top;roof=tree.ray_cast(p,-up,top-bottom);p.y=bottom;foot=tree.ray_cast(p,up,top-bottom)
                if roof[0] is None or foot[0] is None: continue
                low,high=foot[0].y,roof[0].y
                image[row,col,:2]=np.rint(255*np.clip([(low-bottom)/(top-bottom),(high-bottom)/(top-bottom)],0,1))
                n=roof[1] if roof[1].y>0 else -roof[1]
                stone=.48+.21*n.y-.14*n[span]+.10*math.sin(high*.043)
                image[row,col,3]=int(1+254*np.clip(stone,0,1))
                if low<=2.2<=high:edge[row,col]=0.
        # A chamfer distance in actual world units; both axes have their own
        # texel spacing. Under the suspended roof the water is free to pass.
        dx=(right-left)/SPAN;dz=(far-near)/TALL;diagonal=math.hypot(dx,dz)
        for step in [1,-1]:
            for row in range(0,TALL) if step==1 else range(TALL-1,-1,-1):
                for col in range(0,SPAN) if step==1 else range(SPAN-1,-1,-1):
                    value=edge[row,col]
                    for dc,dr,weight in [(-step,0,dx),(0,-step,dz),(-step,-step,diagonal),(step,-step,diagonal)]:
                        x,z=col+dc,row+dr
                        if 0<=x<SPAN and 0<=z<TALL:value=min(value,edge[z,x]+weight)
                    edge[row,col]=value
        image[:,:,2]=np.rint(edge/75.*255)
    (work/'reflection.rgba').write_bytes(field.tobytes())


if __name__ == '__main__':
    if '--' in sys.argv:
        blender_bake(Path(sys.argv[sys.argv.index('--')+1]))
    else:
        from PIL import Image
        with tempfile.TemporaryDirectory() as temp:
            work=Path(temp)
            subprocess.run(['node',HERE/'export-cape-bake.mjs',work], check=True)
            subprocess.run(['blender','-b','-t','1','--python-exit-code','1','-P',__file__,'--',work], check=True)
            for name,mode in [('irradiance','RGB'),('reflection','RGBA')]:
                samples=(work/(name+'.'+mode.lower())).read_bytes()
                # The horizon and low sun are diffuse lighting terms. Five-bit
                # storage is enough after interpolation. Keep the full sampled
                # height precision in R/G and quantise only stone value in A.
                levels=(63,31,31) if name=='irradiance' else (255,255,127,31)
                tables=[bytes(round(round(x/255*n)*255/n) for x in range(256)) for n in levels]
                samples=bytes(tables[i%len(mode)][value] for i,value in enumerate(samples))
                image=Image.frombytes(mode,(256,len(samples)//(256*len(mode))),samples)
                image.save(ROCK/('cape-'+name+'.webp'),lossless=True,method=6)
