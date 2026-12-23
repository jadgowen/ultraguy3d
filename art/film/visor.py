# Dark. The visor comes on, then the cannon; he lifts his head
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scenes import *
import scenes
N=72; S=begin(N); heropaint(6)
def wake(f,p):
    u=smooth(26,46,f); q,l=stand(f,dict(look=10-6*u)); q['head']=R(24-22*u,0,10-8*u); q['spine']=R(10-7*u,0,-5); return q,l
scenes.POSES['wake']=wake; rig=hero('wake',lambda f:(Vector((0,0,0)),.35),N)
for name,at,k in (('visor',20,8),('glow',38,6)):
    p=[n for n in bpy.data.materials[name].node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; s=p.inputs['Emission Strength']
    for f,v in ((1,0),(at,0),(at+2,.7*k),(at+4,.05),(at+7,.25*k),(at+9,.1),(at+14,1.5*k),(at+22,k)): s.default_value=v; s.keyframe_insert('default_value',frame=f)
sky(S,(.002,.003,.01),(.004,.004,.012),(.01,.006,.012),k=.5,cloud=0)
lamp(S,'AREA',(1.6,1.6,2.6),85,(1,.42,.16),to=(0,0,1.5),size=.7); lamp(S,'AREA',(-1.7,1.2,2.2),46,(.25,.45,1),to=(0,0,1.5),size=.5); lamp(S,'AREA',(0,-2.5,3.6),5,(.6,.7,1),to=(0,0,1.5),size=2)
# dust in the light
rnd=random.Random(3); m=bpy.data.materials.new('mote'); m.use_nodes=True; p=[q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'][0]; p.inputs['Emission Color'].default_value=(1,.6,.35,1); p.inputs['Emission Strength'].default_value=.8
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.0022); b=bpy.context.object; b.data.materials.append(m)
for i in range(110):
    o=b.copy(); S.collection.objects.link(o); a=Vector((rnd.uniform(-1,1),rnd.uniform(-1.1,.8),rnd.uniform(.9,2.2))); v=Vector((rnd.uniform(-.02,.05),0,rnd.uniform(.02,.07)))
    for f in(1,N): o.location=a+v*f/24; o.keyframe_insert('location',frame=f)
hz=1.62
camera(S,lambda f:Vector((.30-.10*f/N,-1.32+.22*f/N,hz-.12+.06*f/N)),lambda f:Vector((.0,0,hz-.02)),N,lens=48,fstop=1.6,shake=.004,focus=lambda f:Vector((.03,-.2,hz)))
finish(S,exposure=.5,bloom=.2)
a=sys.argv[sys.argv.index('--')+1:]
if a[0]=='look': preview(S,[int(x) for x in a[1:]],f'{W}/test/s_visor')
else: bpy.ops.wm.save_as_mainfile(filepath=f'{W}/blend/visor.blend'); open(f'{W}/blend/visor.n','w').write(str(N)); print('SAVED',N)
