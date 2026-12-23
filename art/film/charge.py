# The last charge: down the beach, past the camera, and off the edge of the land at CULL's eye. From shot.blend, a moment later
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scenes import *
bpy.ops.wm.open_mainfile(filepath=W+'/shot.blend'); S=bpy.context.scene; N=72; S.frame_start=1; S.frame_end=N
for o in list(bpy.data.objects):
    if o.name.startswith(('puff','clods','grains')) or o.type=='CAMERA': bpy.data.objects.remove(o)
for a in bpy.data.actions:
    for fc in fcurves(a,None) if a.layers else a.fcurves:
        for k in fc.keyframe_points: k.co.x-=191; k.handle_left.x-=191; k.handle_right.x-=191
        if 'time' in fc.data_path: fc.extrapolation='LINEAR'
GO=40; e=Vector((14.3,62.2,0)); C0=Vector((.5,-3.6,0)); D=(e-C0).normalized(); yaw=math.atan2(D.x,-D.y)
def path(f):
    if f<=GO: p=Vector((-1.5,-10.5,0)).lerp(C0+D*8.3,f/GO); return p,yaw-.05
    t=(f-GO)/24*.8; p=C0+D*(8.3+8.2*t); p.z=6.6*t-3.1*t*t; return p,yaw-.05
def charge(f,p):
    if f<=GO-4: return run(f,p)
    a,la=run(min(f,GO),p); b,lb=leap(max(0,f-GO),dict(n=N-GO)); u=smooth(GO-4,GO+6,f); q={}
    for k in b: q[k]=tuple(x+(y-x)*u for x,y in zip(a[k],b[k])) if k.startswith('leg') else (a.get(k,R()).to_quaternion().slerp(b[k].to_quaternion(),u)).to_matrix()
    return q,la.lerp(lb,u)
import scenes; scenes.POSES['charge']=charge
rig=hero('charge',path,N,rate=3.1)
l=lamp(S,'POINT',(0,0,0),0,(.12,.55,1),name='charge',shadow_soft_size=.12)
m=bpy.data.materials.new('charge'); m.use_nodes=True; p=[q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'][0]; p.inputs['Emission Color'].default_value=(.08,.5,1,1); p.inputs['Emission Strength'].default_value=60
bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.11); orb=bpy.context.object; orb.data.materials.append(m)
b=rig.pose.bones['foreArmR']
for f in range(1,N+1,1):
    S.frame_set(f); M=rig.matrix_world@b.matrix; tip=rig.matrix_world@b.tail; d=(tip-rig.matrix_world@b.head).normalized(); u=smooth(GO-14,N-4,f)
    for o in(orb,l): o.location=tip+d*.16; o.keyframe_insert('location',frame=f)
    orb.scale=(u*(1+.18*math.sin(f*2.1))+1e-4,)*3; orb.keyframe_insert('scale',frame=f); l.data.energy=700*u; l.data.keyframe_insert('energy',frame=f)
k=bpy.data.objects['kicker']; k.location=(-3.5,5,2.6); k.data.energy=260; k.rotation_euler=(Vector(k.location)-Vector((1.2,3,1.2))).to_track_quat('Z','Y').to_euler()
camera(S,lambda f:C0+Vector((-.15,-2.2+1.6*smooth(0,N,f),.42+.25*f/N)),lambda f:C0+D*12+Vector((-.35+.35*smooth(10,50,f),0,2.0+1.9*smooth(GO-8,N,f))),N,lens=lambda f:27+13*smooth(GO,N+10,f),fstop=2.8,shake=.012,hits=(12,GO),focus=lambda f:path(f)[0] if f>20 else C0+D*4)
a=sys.argv[sys.argv.index('--')+1:]
if a[0]=='look': preview(S,[int(x) for x in a[1:]],f'{W}/test/s_charge')
else: bpy.ops.wm.save_as_mainfile(filepath=f'{W}/blend/charge.blend'); open(f'{W}/blend/charge.n','w').write(str(N)); print('SAVED',N)
