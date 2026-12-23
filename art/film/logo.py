# The name, in letters you could stub a toe on: dawn behind, a sweep of light, him in front looking up at it
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scenes import *
N=96; S=begin(N); heropaint()
def word(name,x,z,size,face,side,start):
    before=set(bpy.data.objects); bpy.ops.import_curve.svg(filepath=f'{W}/cards/{name}.svg'); os_=[o for o in bpy.data.objects if o not in before]
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.data.dimensions='3D'; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); c=o.data
    bb=[Vector(v) for v in o.bound_box]; w=max(v.x for v in bb)-min(v.x for v in bb); h=max(v.y for v in bb)-min(v.y for v in bb); k=size/h
    c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=.36*size/k/2; c.bevel_depth=.022*size/k; c.bevel_resolution=3; c.resolution_u=16
    bpy.ops.object.origin_set(type='GEOMETRY_ORIGIN',center='BOUNDS'); bpy.ops.object.convert(target='MESH')
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=[q for q in t.nodes if q.type=='BSDF_PRINCIPLED'][0]; tc=new(t,'ShaderNodeTexCoord').outputs['Object']
    wear=ramp(t,ntex(t,.09,9,.75,tc),[(.64,(0,0,0)),(.67,(1,1,1))]); gm=new(t,'ShaderNodeNewGeometry').outputs['Normal']; sp=new(t,'ShaderNodeSeparateXYZ'); t.links.new(gm,sp.inputs[0]); fr=ramp(t,M_(t,'MULTIPLY',sp.outputs[1],-1),[(.55,(0,0,0)),(.8,(1,1,1))])
    t.links.new(mixc(t,M_(t,'MULTIPLY',wear,.35),mixc(t,fr,side,face),(.6,.6,.62)),p.inputs['Base Color']); p.inputs['Metallic'].default_value=.45; p.inputs['Roughness'].default_value=.3; p.inputs['Coat Weight'].default_value=.6; p.inputs['Coat Roughness'].default_value=.1
    o.data.materials.clear(); o.data.materials.append(m); o.data.shade_smooth_by_angle(angle=.6) if hasattr(o.data,'shade_smooth_by_angle') else None
    o.scale=(k,k,k); o.rotation_euler=(math.pi/2,0,0)
    e=bpy.data.objects.new(name+' lean',None); S.collection.objects.link(e); o.parent=e; o.location=(0,0,0)
    sh=.14; o.matrix_parent_inverse=Matrix(((1,0,sh,0),(0,1,0,0),(0,0,1,0),(0,0,0,1)))   # (it leans)
    for f in range(0,N+2):   # slams down out of the camera, and sits
        u=max(0,min(1,(f-start)/7)); q=1-(1-u)**3; b=math.exp(-(f-start-7)/4)*math.sin((f-start-7)*1.1)*.05 if f>start+7 else 0
        e.location=(x,-14*(1-q)+b*3,z+(1-q)*1.5); e.scale=(1+b*.4,)*3; e.keyframe_insert('location',frame=f); e.keyframe_insert('scale',frame=f); o.hide_render=f<start; o.keyframe_insert('hide_render',frame=f)
    return o,w*k
blue,w=word('ULTRAGUY',0,5.15,2.7,srgb('2f86f0'),srgb('0b2a66'),6)
gold,g=word('3D',0,1.95,2.7,srgb('ffb81c'),srgb('5a2e02'),16)
print('WIDE',w,g)
# the ground: wet black glass, him on it
bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,0)); gr=bpy.context.object; m=bpy.data.materials.new('floor'); m.use_nodes=True; t=m.node_tree; p=[q for q in t.nodes if q.type=='BSDF_PRINCIPLED'][0]; geo=new(t,'ShaderNodeNewGeometry').outputs['Position']
p.inputs['Base Color'].default_value=(.012,.014,.02,1); t.links.new(ramp(t,ntex(t,.35,7,.65,geo),[(.4,(.07,)*3),(.65,(.34,)*3)]),p.inputs['Roughness']); gr.data.materials.append(m)
hero('stand',lambda f:(Vector((6.6,-3.2,0)),.55),N,look=24)
sd=Vector((-.02,1,.16)); sky(S,(.004,.007,.03),(.03,.016,.06),(.36,.09,.05),sun=sd,suncol=(1,.42,.16),glow=.75,k=.8,cloud=.7,disc=9); sunlamp(S,sd,4,(1,.45,.2))
lamp(S,'AREA',(-9,-10,9),1100,(.55,.72,1),to=(0,0,4),size=6); lamp(S,'AREA',(9,-9,3),420,(1,.6,.3),to=(2,0,3),size=4); lamp(S,'AREA',(8.8,-.8,3),260,(1,.6,.3),to=(6.6,-3.2,1.2),size=1.4)
sw=lamp(S,'AREA',(-14,-6,6),0,(1,.95,.85),to=(-6,0,4),size=1.5)   # a sweep of light along it
for f in range(30,72): u=(f-30)/40; sw.location=(-14+28*u,-5,6.5); sw.rotation_euler=(Vector(sw.location)-Vector((-14+28*u+1,0,4))).to_track_quat('Z','Y').to_euler(); sw.data.energy=1500*math.sin(math.pi*min(1,u)); sw.keyframe_insert('location',frame=f); sw.keyframe_insert('rotation_euler',frame=f); sw.data.keyframe_insert('energy',frame=f)
camera(S,lambda f:Vector((-3.4+1.6*f/N,-19.6+1.0*smooth(0,N,f),.75)),lambda f:Vector((.35,0,3.6)),N,lens=32,fstop=4,shake=.006,hits=(13,23),focus=lambda f:Vector((0,0,4)))
haze(m:=bpy.data.materials['floor'],(.16,.05,.05),30,120,.7)
finish(S,exposure=.35,bloom=.16)
a=sys.argv[sys.argv.index('--')+1:]
if a[0]=='look': preview(S,[int(x) for x in a[1:]],f'{W}/test/s_logo')
else: bpy.ops.wm.save_as_mainfile(filepath=f'{W}/blend/logo.blend'); print('SAVED',N)
