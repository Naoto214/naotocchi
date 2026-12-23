"""Rebuild this original shore study with blender -b -P art/coast/make_tidepool.py.

Coordinates in Blender are Z-up. One character is roughly 110 units tall.
All components are authored here and exported as one portable, textureless glTF mesh.
"""
from pathlib import Path
from math import sin, cos, pi
from random import Random
import bpy
from mathutils import Vector

rng = Random(214)
tau = 2*pi
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, slots, colors, smooth = [], [], [], [], []
materials = []

def surface(name, rgb, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    m.diffuse_color = (*rgb, 1)
    materials.append(m)
    return len(materials)-1

stone = surface("Wave-polished schist", (.34,.37,.35), .82)
wet = surface("Wet intertidal shelf", (.12,.20,.18), .36)
water = surface("Clear jade shallows", (.10,.45,.45), .22)
calcite = surface("Pale shell ridges", (.86,.72,.48), .52)
shell = surface("Rose scallop", (.80,.29,.19), .49)
kelp = surface("Olive bladderwrack", (.19,.33,.09), .42)
rope = surface("Tarred willow and hemp", (.38,.20,.087), .88)
float_red = surface("Vermilion marker floats", (.87,.22,.095), .5)

def meshpart(points, polys, mat, tint=(1,1,1), soft=False):
    start = len(verts)
    verts.extend(points)
    colors.extend([(*tint,1)] * len(points))
    for poly in polys:
        faces.append(tuple(start+i for i in poly))
        slots.append(mat)
        smooth.append(soft)

def ringgrid(n, rings):
    return [(r*n+i,r*n+(i+1)%n,(r+1)*n+(i+1)%n,(r+1)*n+i)
            for r in range(rings-1) for i in range(n)]

def cord(points,r,mat,tint=(1,1,1),sides=5):
    rings=[]
    pts=[Vector(p) for p in points]
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        n=t.cross(Vector((0,0,1)) if abs(t.z)<.88 else Vector((0,1,0))).normalized()
        b=t.cross(n)
        rings.extend(p+r*(cos(j*tau/sides)*n+sin(j*tau/sides)*b) for j in range(sides))
    meshpart(rings,ringgrid(sides,len(pts)),mat,tint,True)

def slab(x,y,rx,ry,h,ang,mat):
    count=9
    rim=[(i*tau/count+rng.uniform(-.11,.11),rng.uniform(.82,1.1),rng.uniform(-.08,.08)) for i in range(count)]
    points=[]
    for rad,level,dx in [(1,-.2,0),(1,.26,0),(.87,.75,.06),(.62,1,.12)]:
        for a,rr,dz in rim:
            lx=rx*(rad*rr*cos(a)+dx); ly=ry*rad*rr*sin(a)
            points.append((x+lx*cos(ang)-ly*sin(ang),y+lx*sin(ang)+ly*cos(ang),h*(level+dz)))
    polys=ringgrid(count,4)+[tuple(range(3*count,4*count))]
    tint=rng.uniform(.57,1)
    meshpart(points,polys,mat,(tint,tint*.97,tint*.90))
    return h

# A shallow, irregular basin with a light turquoise centre and dark waterline.
count=43
outline=[1+.05*sin(i*tau/count*3)+.07*sin(i*tau/count*7+.3) for i in range(count)]
for inner,outer,z1,z2,mat,tint in [
        (.002,.48,1.95,2.1,water,(.59,.91,.83)),
        (.48,.83,2.1,2.3,water,(.56,.83,.73)),
        (.83,1,2.3,2.5,water,(.39,.66,.57)),
        (1,1.09,2.5,2.1,wet,(.75,.82,.65))]:
    pts=[]
    for r,z in [(inner,z1),(outer,z2)]:
        pts.extend((87*r*outline[i]*cos(i*tau/count)-31,50*r*outline[i]*sin(i*tau/count),z) for i in range(count))
    meshpart(pts,[tuple(reversed(f)) for f in ringgrid(count,2)],mat,tint)

for i in range(20):
    a=i*tau/20
    x=-31+100*cos(a); y=54*sin(a)
    slab(x,y,rng.uniform(15,29),rng.uniform(8,17),rng.uniform(5,16),a+pi/2,stone if i%3 else wet)
for x,y,rx,ry,h,a in [(-145,9,34,20,37,-.2),(-143,-17,39,12,18,.1),(-126,35,35,16,28,-.36),(50,42,28,11,22,-.2)]:
    slab(x,y,rx,ry,h,a,stone)
for i in range(22):
    a=rng.uniform(0,tau); r=rng.uniform(1.16,1.47)
    x=-31+98*r*cos(a); y=48*r*sin(a)
    slab(x,y,rng.uniform(2,7),rng.uniform(2,5),rng.uniform(1,4),a,wet)

# Fluted, cupped fan shells fan out from their narrow hinge.
def scallop(x,y,z,s,heading,mat):
    pts=[]
    steps=24
    for row in range(5):
        r=.035+row*.24
        for i in range(steps+1):
            a=(i/steps-.5)*2.38
            lx=s*r*sin(a); ly=s*r*cos(a)*(1 if i%2==0 else .97)
            pz=z+s*(.17*sin(pi*r)+(.04 if i%2==0 else 0)*r)
            pts.append((x+lx*cos(heading)-ly*sin(heading),y+lx*sin(heading)+ly*cos(heading),pz))
    polys=[(j*(steps+1)+i,(j+1)*(steps+1)+i,(j+1)*(steps+1)+i+1,j*(steps+1)+i+1) for j in range(4) for i in range(steps)]
    meshpart(pts,[tuple(reversed(p)) for p in polys],mat)

for x,y,s,a in [(-39,-70,13,.8),(-22,-61,9,-.7),(26,-54,10,1.9),(-108,-53,7,2.3),(48,-45,8,1.1)]:
    scallop(x,y,1,s,a,shell if x%2 else calcite)

# Limpets attached to the larger outcrops and starfish on the sand.
for bx,by,z in [(-143,9,36),(-125,35,28)]:
    for k in range(7):
        x=bx+rng.uniform(-8,8); y=by+rng.uniform(-5,5); r=rng.uniform(1.4,2.8)
        p=[(x+r*cos(i*tau/9),y+r*sin(i*tau/9),z) for i in range(9)]+[(x+.4,y,z+r*.67)]
        meshpart(p,[(i,(i+1)%9,9) for i in range(9)],calcite,(.9,.87,.72))

for x,y,rot in [(-80,-60,.1),(12,-59,.9)]:
    pts=[(x,y,3)]
    for i in range(10):
        a=i*pi/5+rot; r=9 if i%2==0 else 3.3
        pts.append((x+r*cos(a),y+r*sin(a),1))
    meshpart(pts,[(0,i+1,(i+1)%10+1) for i in range(10)],float_red)

# The fronds undulate, widen near the tip and fold along their midrib.
for x,y in [(-92,17),(-101,-7),(13,32),(-8,-34)]:
    for k in range(8):
        a=rng.uniform(0,tau); length=rng.uniform(12,25)
        pts=[]
        for i in range(8):
            t=i/7; w=.25+2.1*sin(pi*t)**.6
            px=x+cos(a)*length*t+sin(t*8+k)*1.6; py=y+sin(a)*length*t
            z=2.9+sin(t*pi)*3.4+sin(6*t+k)*.9
            pts.extend([(px-sin(a)*w,py+cos(a)*w,z),(px,py,z+1),(px+sin(a)*w,py-cos(a)*w,z)])
        meshpart(pts,[(3*i+j,3*i+j+1,3*i+j+4,3*i+j+3) for i in range(7) for j in range(2)],kelp,(.85,1,.69))

# Woven lobster pot on dry sand, with curved ribs, split willow laths and funnel.
cx,cy=118,24
def arch(x,t):
    return (x,cy+19*cos(t),1+27*sin(t))
for x in (85,96,107,118,129,140,151):
    cord([arch(x,j*pi/12) for j in range(13)],1.05,rope)
for j in range(14):
    a=j*pi/13
    cord([arch(85+11*k,a+.018*(-1)**k) for k in range(7)],.68,rope,(.79,.83,.70))
for x in (85,151):
    for a in (.35,.7,1.05,1.4,1.75,2.1,2.45,2.8):
        _,y,z=arch(x,a)
        cord([(x,y,z),(x+(12 if x==85 else -12),cy+.36*(y-cy),9+.32*(z-9))],.66,rope)
for j in (-1,1):
    cord([(78,cy+j*19,2),(158,cy+j*19,2)],1.7,rope)
coil=[(137+(9+.48*a)*cos(a),-23+(7+.44*a)*sin(a),1.6) for a in (k*.3 for k in range(61))]
cord(coil,1,rope)
cord([coil[-1],(154,-32,1.3),(169,-12,1.5),(158,9,2),(151,18,7)],.85,rope)
for x,y in [(148,-40),(161,-31)]:
    pts=[]
    for z,rad in [(0,2),(2,4),(8,4.7),(12,2)]:
        pts.extend((x+rad*cos(i*tau/9),y+rad*sin(i*tau/9),z) for i in range(9))
    meshpart(pts,ringgrid(9,4)+[tuple(range(27,36))],float_red)

# One mesh for inexpensive distance culling. Baked colours are material tints.
mesh=bpy.data.meshes.new("Tidal shelf and creel")
mesh.from_pydata(verts,[],faces)
for m in materials:mesh.materials.append(m)
for poly,mi,shade in zip(mesh.polygons,slots,smooth):
    poly.material_index=mi
    poly.use_smooth=shade
vcol=mesh.color_attributes.new(name="Coastal tint",type='BYTE_COLOR',domain='POINT')
for dest,rgba in zip(vcol.data,colors):dest.color=rgba
mesh.update()
obj=bpy.data.objects.new("Tidal shelf and creel",mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).with_name("tidepool.glb")),export_format='GLB',
                         export_yup=True,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
