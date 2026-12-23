"""Original Blender fish-drying rack. Run blender -b -P art/coast/make_drying_rack.py."""
from pathlib import Path
from math import sin, cos, pi
from random import Random
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(42)
verts, faces, mids = [], [], []
materials = []

def material(name, rgb, rough, metallic=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb,1)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metallic
    materials.append(m)
    return len(materials)-1

wood = material("Sun-silvered cedar", (.38,.26,.15), .92)
endgrain = material("Raw cut cedar", (.56,.38,.19), .87)
hemp = material("Jute lashings and reed", (.58,.37,.16), .91)
silver = material("Mackerel skin", (.31,.47,.51), .37,.28)
ochre = material("Amber smoked skin", (.57,.28,.10), .55)
flesh = material("Pale split fillet", (.91,.66,.39), .57)
dark = material("Indigo ticking", (.10,.21,.23), .91)
cloth = material("Coarse flax sailcloth", (.80,.68,.45), .95)
stone = material("Granite feet", (.28,.31,.28), .91)

def part(p, f, mat):
    n=len(verts)
    verts.extend(p)
    faces.extend(tuple(n+i for i in face) for face in f)
    mids.extend([mat]*len(f))

def stick(a,b,rx,ry,mat,n=6,rough=0):
    start,end=Vector(a),Vector(b)
    axis=(end-start).normalized()
    side=axis.cross(Vector((0,0,1)) if abs(axis.z)<.87 else Vector((0,1,0))).normalized()
    up=axis.cross(side)
    pts=[]
    for base in (start,end):
        for j in range(n):
            theta=(j+.5)*2*pi/n
            k=1+rng.uniform(-rough,rough)
            pts.append(base+k*(rx*cos(theta)*side+ry*sin(theta)*up))
    fs=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    fs.extend([tuple(reversed(range(n))),tuple(range(n,n*2))])
    part(pts,fs,mat)

def plank(x,y,z,w,d,h,mat):
    p=[(x+i*w/2,y+j*d/2,z+k*h) for k in [0,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    part(p,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

def coil(x,y,z,r,steps):
    pts=[(x+r*cos(i*pi/3),y+r*sin(i*pi/3),z+i*.28) for i in range(steps+1)]
    for a,b in zip(pts,pts[1:]): stick(a,b,.65,.65,hemp,4)

for x in [-61,61]:
    for y in [-17,17]:
        # Tapered, battered stones sit below each foot; retain the uneven ring profile.
        stick((x,y,-1),(x+.8,y,6),7.8,7,stone,7,.18)
        stick((x,y,4),(x+.8,y-.7,118),3.3,3,wood,7,.10)
        coil(x+.6,y-.4,100,3.5,20)
    stick((x,-20,104),(x,20,104),2.7,3,wood)
    stick((x,-17,26),(x,17,71),2.1,2.1,wood)
    stick((x,17,26),(x,-17,70),2.1,2.1,wood)
for y in [-17,17]:
    stick((-70,y,105),(70,y,106),3.2,3,wood,8,.06)
    stick((-61,y,24),(61,y,24),2.5,2.4,wood)
    stick((-61,y,80),(-38,y,105),2.2,2.1,wood)
    stick((61,y,80),(38,y,105),2.2,2.1,wood)

# Lifted removable slatted drying trays have rims and alternating reed inserts.
for xc in [-32,32]:
    for dx in [-28,28]:plank(xc+dx,0,26,2.3,37,5,endgrain)
    for dy in [-18,18]:plank(xc,dy,26,57,2.3,5,endgrain)
    for j in range(12):
        plank(xc-24+j*4.35,0,26.5,2.9,34,1.4,hemp if j%3==0 else wood)

# Fillets hang by the tapered tail, split belly forward, dark dorsal skin on the back.
def fish(x,y,z,sc,turn,skin):
    c,s=cos(turn),sin(turn)
    def p(dx,dy,dz):
        return (x+sc*(dx*c-dy*s),y+sc*(dx*s+dy*c),z+sc*dz)
    cuts=[(0,1.25),(3,2.15),(9,4.68),(17,5.15),(22,3.6),(25,1.2)]
    left=[p(-w,-.7,-h) for h,w in cuts]
    right=[p(w,-.7,-h) for h,w in cuts]
    spine=[p(0,.85,-h) for h,w in cuts]
    front=[p(0,-1.45,-h) for h,w in cuts]
    n=len(cuts)
    for a,b,m in [(left,spine,skin),(spine,right,skin),(right,front,flesh),(front,left,flesh)]:
        part(a+b,[(i,i+1,i+n+1,i+n) for i in range(n-1)],m)
    part([p(-3.9,-.3,5),p(0,0,2),p(3.9,-.3,5),p(1.3,-.3,-.3),p(-1.3,-.3,-.3)],[(0,1,4),(1,3,4),(1,2,3)],skin)
    for side in [-1,1]:
        for h in [8,12,16,20]:
            part([p(side*.45,-1.52,-h),p(side*3.3,-1,-h+1.9),p(side*3.3,-1.03,-h+2.5)],[(0,1,2)],skin)
    # One explicitly visible narrow skin edge, even when viewed from the front.
    for a in [-1,1]:
        part([p(a*(w-.8),-.78,-h) for h,w in cuts]+[p(a*w,-.73,-h) for h,w in cuts],
             [(i,i+1,i+n+1,i+n) for i in range(n-1)],skin)

for k,x in enumerate([-49,-33,-16,2,21,41,52]):
    y=-13 if k%2 else 1
    low=92-rng.uniform(0,12)
    stick((x,-17,105),(x,y,low+2),.80,.8,hemp,5)
    fish(x,y,low,rng.uniform(.78,1.22),rng.uniform(-.45,.52),silver if k%3 else ochre)

# Tensioned woven shade flap. Its profile sags between spars with a scalloped front hem.
cols, rows = 24, 5
def canopy(i,j):
    x=-72+i*6
    t=j/(rows-1)
    u=i/cols
    return (x,22-t*47,124-t*11-4*sin(u*pi)-2.5*sin(t*pi)-(i%2)*1.3*t)
pts=[canopy(i,j) for j in range(rows) for i in range(cols+1)]
for j in range(rows-1):
    for i in range(cols):
        n=j*(cols+1)+i
        part([pts[n],pts[n+1],pts[n+cols+2],pts[n+cols+1]],[(3,2,1,0)],dark if i%9 in [0,1] else cloth)
for dy,z in [(21,122),(-24,112)]:
    stick((-72,dy,z),(72,dy,z),1.4,1.4,wood,6)
for i in range(0,cols+1,2):
    x,y,z=canopy(i,rows-1)
    stick((x,y,z),(x+rng.uniform(-1,1),y-.7,z-rng.uniform(1.4,3.5)),.42,.42,hemp,4)

m=bpy.data.meshes.new("Market drying rack")
m.from_pydata(verts,[],faces)
for material in materials:m.materials.append(material)
for poly,idx in zip(m.polygons,mids):poly.material_index=idx
m.update()
o=bpy.data.objects.new("Market drying rack",m)
bpy.context.collection.objects.link(o)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).with_name("drying-rack.glb")),export_format='GLB',export_animations=False,export_yup=True)
