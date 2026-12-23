# The trailer, shot by shot. blender -b --python shots.py -- <shot> look f1 f2 ...   |   -- <shot> save
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scenes import *
def bolt(S,a,b,f0,speed=34,col=(.05,.55,1),r=.09):
    """A shot of his: a plasma bolt, its light, and the flash it leaves with."""
    a=Vector(a); b=Vector(b); n=max(2,(b-a).length/speed*24); m=bpy.data.materials.get('bolt')
    if not m:
        m=bpy.data.materials.new('bolt'); m.use_nodes=True; p=[q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'][0]; p.inputs['Emission Color'].default_value=(*col,1); p.inputs['Emission Strength'].default_value=40; p.inputs['Base Color'].default_value=(0,0,0,1)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=r); o=bpy.context.object; o.data.materials.append(m); o.scale=(1,1,3.2); o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler(); l=lamp(S,'POINT',a,0,(.15,.6,1),shadow_soft_size=.1); fl=lamp(S,'POINT',a+(b-a).normalized()*.25,0,(.3,.7,1),shadow_soft_size=.08)
    for f,k in((f0-1,0),(f0,1),(f0+n,1),(f0+n+1,0)):
        u=max(0,min(1,(f-f0)/n)); o.location=l.location=a.lerp(b,u); o.scale=(k+1e-4,k+1e-4,3.2*k+1e-4)
        for q in(o,l): q.keyframe_insert('location',frame=f)
        o.keyframe_insert('scale',frame=f); l.data.energy=260*k; l.data.keyframe_insert('energy',frame=f)
    for q in(o,l):
        for fc in fcurves(q.animation_data.action,q.animation_data):
            for k in fc.keyframe_points: k.interpolation='LINEAR'
    for f,e in((f0-1,0),(f0,900),(f0+5,0)): fl.data.energy=e; fl.data.keyframe_insert('energy',frame=f)
    for f,e in((f0+n-1,0),(f0+n,1),(f0+n+7,0)): pass
    hit=lamp(S,'POINT',b-(b-a).normalized()*.5,0,(.3,.7,1),shadow_soft_size=.3)
    for f,e in((f0+n-1,0),(f0+n,2200),(f0+n+8,0)): hit.data.energy=e; hit.data.keyframe_insert('energy',frame=f)
def muzzle(at,yaw,h=1.33,out=1.0): # (about where the cannon's end is, aiming)
    d=Vector((math.sin(yaw),-math.cos(yaw),0)); r=Vector((-d.y,d.x,0)); return Vector(at)+d*out-r*.22*-1*-1+Vector((0,0,h))
def fight(n,start,N,at=None,cam=((1.1,2.6,1.5),(.7,2.1,1.35)),aimz=1.8,lens=28,pose='aim',mood=None,shots=(),fstop=2.8,hits=(),focus='boss',k=1.0,tilt=0,back=0,shake=.03,zb=0,mix=.75,dist=0,lift=0,**hp):
    S=begin(N); heropaint(); I=info(n); made=place(n,start); [setattr(o,'hide_render',True) for o in made if o.type=='MESH' and max(o.dimensions)>400 and min(o.dimensions)<1]; s0=int(start*24)
    bs=[V3(p[:3]) for p in I['boss']]; bp=lambda f:sum((bs[max(0,min(len(bs)-1,s0+f+j))] for j in range(-6,7)),Vector())/13
    h=V3(at) if at else V3(I['hero'][s0][:3]); d=bp(N//2)-h; d.z=0; d.normalize(); r=Vector((d.y,-d.x,0)); h=bp(N//2)-d*dist if dist else h-d*back; h.z=(V3(at) if at else V3(I['hero'][s0][:3])).z+lift; yaw=math.atan2(d.x,-d.y)
    if pose: hero(pose,lambda f:(h,yaw),N,shots=shots,tilt=tilt,**hp)
    else: nohero()
    for f in shots: bolt(S,muzzle(h,yaw),bp(f+8)+Vector((0,0,aimz+zb)),f)
    c0,c1=cam; P=lambda f:(lambda u:h+r*(c0[0]+(c1[0]-c0[0])*u)-d*(c0[1]+(c1[1]-c0[1])*u)+Vector((0,0,c0[2]+(c1[2]-c0[2])*u)))(f/N)
    A=lambda f:(h+d*2+Vector((0,0,1.4))).lerp(bp(f)+Vector((0,0,aimz)),mix)
    camera(S,P,A,N,lens=lens,fstop=fstop,shake=shake,hits=hits,focus=(lambda f:bp(f)+Vector((0,0,aimz))) if focus=='boss' else (lambda f:h+Vector((0,0,1.4))))
    mood(S,I,h,bp(N//2),d,r); return S
def rim(S,h,d,r,col,cool,e=120): # an edge of light on him, and a little to fill
    lamp(S,'AREA',h+d*2.2+r*2.4+Vector((0,0,3)),e,col,to=h+Vector((0,0,1.2)),size=1.4); lamp(S,'AREA',h-d*3-r*2.5+Vector((0,0,2.4)),e*.35,cool,to=h+Vector((0,0,1.2)),size=3)

def m_vertex(S,I,h,b,d,r):
    sky(S,(.02,.04,.1),(.06,.08,.14),(.2,.14,.1),k=.5); gamelights(S,I,1.6,b); lamp(S,'AREA',b+Vector((0,0,11)),1500,(1,.72,.42),to=b,size=5); lamp(S,'AREA',b+r*9+Vector((0,0,5)),900,(.35,1,.35),to=b,size=2.5); lamp(S,'AREA',b-r*9+d*3+Vector((0,0,4)),700,(.4,.6,1),to=b,size=3); rim(S,h,d,r,(1,.7,.4),(.4,.6,1)); allhaze((.10,.075,.05),6,60,.8); finish(S,.35)
def m_edge(S,I,h,b,d,r):
    sd=(d*1.0+r*.55+Vector((0,0,.22))); sky(S,(.015,.02,.07),(.12,.05,.12),(.8,.22,.08),sun=sd,suncol=(1,.45,.2),glow=.9,k=.9); sunlamp(S,sd,3.2,(1,.45,.22)); gamelights(S,I,1.2,b); lamp(S,'POINT',b+Vector((0,0,2.2)),500,(1,.06,.05),shadow_soft_size=.4); rim(S,h,d,r,(1,.5,.25),(.35,.5,1)); allhaze((.36,.12,.09),12,110,.7); finish(S,.3)
def m_ray(S,I,h,b,d,r):
    sd=(d*.9-r*.7+Vector((0,0,.35))); sky(S,(.05,.16,.4),(.35,.42,.55),(1,.62,.32),sun=sd,suncol=(1,.75,.4),glow=.8,k=.9); sunlamp(S,sd,5,(1,.74,.42)); gamelights(S,I,.8,b); lamp(S,'AREA',b-d*7+r*4+Vector((0,0,3)),500,(1,.8,.5),to=b,size=3); rim(S,h,d,r,(1,.75,.4),(.5,.65,1),90); allhaze((.75,.46,.26),14,110,.8); finish(S,-.05)
def m_fog(S,I,h,b,d,r):
    sky(S,(.008,.015,.02),(.02,.035,.035),(.05,.07,.06),k=.7,cloud=0); lamp(S,'AREA',b+d*7+Vector((0,0,8)),2600,(.35,.75,.62),to=b,size=5); lamp(S,'POINT',b+Vector((0,0,1.4))-d*.6,420,(1,.28,.05),shadow_soft_size=.5); gamelights(S,I,1.0,b); rim(S,h,d,r,(1,.45,.2),(.3,.7,.65),90); allhaze((.045,.085,.075),4,22,.93); finish(S,.55)
def m_spline(S,I,h,b,d,r):
    sky(S,(.006,.01,.04),(.04,.02,.10),(.30,.08,.30),k=.9,suncol=(.8,.2,.7)); lamp(S,'SUN',(0,0,60),1.2,(.45,.55,1)).rotation_euler=(.6,.4,0); lamp(S,'POINT',b+Vector((0,0,4)),6000,(1,.12,.3),shadow_soft_size=1); rim(S,h,d,r,(.3,.8,1),(1,.3,.7),160); allhaze((.10,.035,.13),30,170,.85); finish(S,.4)
def m_scale(S,I,h,b,d,r):
    sd=(d*.8+r*.9+Vector((0,0,.4))); sky(S,(.04,.11,.3),(.28,.36,.5),(.95,.62,.4),sun=sd,suncol=(1,.7,.42),glow=.8,k=.9); sunlamp(S,sd,4.6,(1,.72,.45)); rim(S,h,d,r,(1,.7,.4),(.45,.62,1),130); allhaze((.60,.42,.32),12,130,.85); finish(S,.0)
def m_clip(S,I,h,b,d,r):
    sd=(d*.7-r+Vector((0,0,.5))); sky(S,(.03,.015,.09),(.18,.07,.28),(.75,.25,.5),sun=sd,suncol=(1,.45,.65),glow=.8,k=.9); sunlamp(S,sd,3.4,(1,.62,.66)); lamp(S,'POINT',b+Vector((0,0,2)),700,(.1,1,.75),shadow_soft_size=.6); rim(S,h,d,r,(1,.5,.7),(.3,1,.85),120); allhaze((.36,.13,.30),16,150,.75); finish(S,.2)
def m_face(S,I,h,b,d,r):
    sky(S,(.0,.01,.02),(.0,.02,.03),(.01,.04,.05),k=.5,cloud=0); gamelights(S,I,1.3,b); lamp(S,'AREA',b+Vector((0,0,11)),2200,(.25,.85,1),to=b,size=4); lamp(S,'AREA',b-r*8-d*3+Vector((0,0,3)),500,(1,.4,.15),to=b+Vector((0,0,4)),size=2); rim(S,h,d,r,(.3,.85,1),(1,.45,.2),130); allhaze((.01,.055,.075),6,40,.9); finish(S,.45)
def m_normal(S,I,h,b,d,r):
    sky(S,(.01,.005,.03),(.03,.015,.07),(.08,.04,.14),k=.6,cloud=0); gamelights(S,I,1.2,b); lamp(S,'AREA',b+Vector((0,0,11))+d*4,2600,(.62,.5,1),to=b,size=5); lamp(S,'AREA',b+r*8-d*2+Vector((0,0,2)),900,(1,.55,.2),to=b+Vector((0,0,3)),size=2); rim(S,h,d,r,(.7,.5,1),(1,.6,.3),130); allhaze((.05,.028,.10),6,45,.85); finish(S,.45)

def carve(made,gone): # (buildings in the way of the sun)
    for o in made:
        if o.type!='MESH' or max(o.dimensions)<90: continue
        bm=bmesh.new(); bm.from_mesh(o.data); isl=[]; seen=set()
        for f in bm.faces:
            if f in seen: continue
            st=[f]; g=[]; seen.add(f)
            while st:
                q=st.pop(); g.append(q)
                for e in q.edges:
                    for k in e.link_faces:
                        if k not in seen: seen.add(k); st.append(k)
            isl.append(g)
        bad=[f for g in isl for f in g if gone(o.matrix_world@(sum((x.calc_center_median() for x in g),Vector())/len(g)))]
        print('CARVED',o.name,len(isl),len(bad),len(bm.faces)); bmesh.ops.delete(bm,geom=bad,context='FACES'); bm.to_mesh(o.data); bm.free()
def street():
    N=96; S=begin(N); heropaint(); I=info('hub'); sk=place('hub',0); carve(sk,lambda c:abs(c.x-13)<15 and c.y>1.5 and c.z>-15); h=V3(I['hero'][0][:3])+Vector((0,7,0)); hero('stand',lambda f:(h,math.pi),N,look=0)
    sd=Vector((.12,1,.10)); sky(S,(.02,.035,.12),(.22,.10,.20),(1.0,.34,.12),sun=sd,suncol=(1,.5,.2),glow=1.1,k=1); sunlamp(S,sd+Vector((0,0,.12)),5.5,(1,.48,.22)); gamelights(S,I,1.2,h,most=16); rim(S,h,Vector((0,1,0)),Vector((1,0,0)),(1,.55,.25),(.4,.55,1),60)
    camera(S,lambda f:h+Vector((-.9+.5*f/N,-5.6+1.7*smooth(0,N,f),.45+1.1*smooth(0,N,f))),lambda f:h+Vector((.15,10,2.6)),N,lens=30,fstop=2.4,focus=lambda f:h+Vector((0,0,1.2)),shake=.02); allhaze((.75,.27,.13),22,120,.75); finish(S,.1); return S
def city():
    N=84; S=begin(N); heropaint(); I=info('mission1'); place('mission1',0); h=V3(I['hero'][0][:3]); st=lambda f:h+Vector((0,-3+f*.21,0)); hero('run',lambda f:(st(f),math.pi),N)
    sd=Vector((-.5,1,.28)); sky(S,(.03,.10,.32),(.32,.36,.5),(1,.62,.34),sun=sd,suncol=(1,.68,.36),glow=.9,k=1); sunlamp(S,sd,5,(1,.68,.38)); gamelights(S,I,.8,h)
    camera(S,lambda f:st(f)+Vector((1.7-.9*f/N,-3.4,.5+.5*f/N)),lambda f:st(f)+Vector((-.1,4,1.7)),N,lens=24,fstop=3.2,focus=lambda f:st(f)+Vector((0,0,1.2)),shake=.05); allhaze((.72,.42,.26),16,150,.85); finish(S,.05); return S
def m_depth(S,I,h,b,d,r):
    sky(S,(.0,.006,.012),(.0,.012,.02),(.005,.02,.03),k=.5,cloud=0); gamelights(S,I,1.2,b); lamp(S,'AREA',b+Vector((0,0,11))+d*4,3200,(.35,.75,1),to=b,size=5); lamp(S,'AREA',b-r*7-d*7+Vector((0,0,6)),1500,(.45,.7,1),to=b+Vector((0,0,4)),size=4); lamp(S,'AREA',b+r*8-d*3+Vector((0,0,3)),1900,(1,.5,.18),to=b+Vector((0,0,2)),size=2.5); rim(S,h,d,r,(1,.6,.3),(.3,.7,1),120); allhaze((.02,.06,.09),9,38,.85)
def m_vantage(S,I,h,b,d,r):
    sd=(d*.9+r*.6+Vector((0,0,.3))); sky(S,(.03,.05,.2),(.25,.18,.38),(1,.42,.36),sun=sd,suncol=(1,.52,.4),glow=.8,k=.9); sunlamp(S,sd,4,(1,.55,.42)); gamelights(S,I,.8,b); lamp(S,'AREA',b-d*7-r*5+Vector((0,0,4)),700,(.55,.6,1),to=b+Vector((0,0,2)),size=4); rim(S,h,d,r,(1,.6,.45),(.5,.6,1),130); allhaze((.42,.22,.26),14,90,.75)
def home(cam=((32.7,-17.6,1.25),(32.2,-17.1,1.3)),to=((30.9,-12.4,1.3),(30.8,-12.4,1.32)),at=(32.9,-13.9,0),face=-2.0,lens=33,N=96):
    S=begin(N); heropaint(); I=info('home'); place('home',0); hero('stand',lambda f:(Vector(at),face),N,look=-16)
    sd=Vector((-1,.55,.16)); sky(S,(.03,.05,.16),(.30,.14,.20),(1,.42,.18),sun=sd,suncol=(1,.52,.25),glow=.8,k=.85); sunlamp(S,sd,4.2,(1,.5,.25)); gamelights(S,I,1.0,Vector((30,-12,1)),most=12)
    lamp(S,'AREA',(36,-19,4),190,(.55,.68,1),to=(30,-12,1),size=4)
    L=lambda a,b:(lambda f:Vector(a).lerp(Vector(b),f/N)); camera(S,L(*cam),L(*to),N,lens=lens,fstop=2.2,shake=.006,focus=lambda f:Vector((31,-13,1))); allhaze((.45,.20,.12),18,120,.7); return S
SHOTS=dict(home=home,street=street,city=city,
 vertex=lambda:fight('vertex',2.0,48,mood=m_vertex,at=(-3,0,-436),aimz=1.6,shots=(8,20,32),hits=(20,),dist=6.5,cam=((1.1,2.4,.6),(.7,2.0,.7)),lens=26),
 depth=lambda:fight('depth',.5,48,mood=m_depth,cam=((1.3,2.5,.5),(.9,2.1,.7)),dist=7,aimz=2.6,lens=25,shots=(12,26)),
 vantage=lambda:fight('vantage',.5,48,mood=m_vantage,cam=((-1.4,2.5,.5),(-1.0,2.1,.7)),dist=7,aimz=2.4,lens=25,shots=(12,28)),
 edge=lambda:fight('edge',4.0,48,mood=m_edge,cam=((-1.3,2.4,.5),(-1.0,2.9,.6)),dist=5.5,aimz=1.9,lens=28,shots=(18,30)),
 ray=lambda:fight('ray',0.2,48,mood=m_ray,cam=((1.0,2.7,.7),(1.4,2.3,.9)),aimz=.4,shots=(14,26,38)),
 fog=lambda:fight('fog',1.9,40,mood=m_fog,cam=((1.7,2.4,.45),(1.2,2.0,.65)),aimz=2.4,at=(1.2,0,-418.3),pose='stand',lens=26,mix=.85),
 spline=lambda:fight('spline',0.5,48,mood=m_spline,cam=((1.6,4.2,-.2),(1.2,3.4,.5)),at=(905.3,-5,-1500),aimz=8,lens=26,mix=.8,dist=20,lift=6,pose='leap'),
 scale=lambda:fight('scale',0.5,60,mood=m_scale,cam=((2.4,3.6,.25),(2.0,3.1,.3)),aimz=7.2,lens=18,dist=13,pose='stand'),
 clip=lambda:fight('clip',0.1,48,mood=m_clip,cam=((2.0,2.6,.7),(1.4,2.3,.8)),aimz=2.0,shots=(12,24,36),dist=7,lens=26,mix=.85),
 face=lambda:fight('face',1.0,48,mood=m_face,cam=((1.3,2.4,.5),(.9,2.0,.6)),aimz=5,dist=7,lens=22,shots=(16,28),tilt=-25),
 normal=lambda:fight('normal',2.2,48,mood=m_normal,cam=((-1.2,2.4,.5),(-.8,2.0,.6)),aimz=3.6,dist=7,lens=22,hits=(20,)))
if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:]; S=SHOTS[a[0]]()
    if a[1]=='look': preview(S,[int(x) for x in a[2:]],f'{W}/test/s_{a[0]}',pct=25,samples=8)
    else: bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{W}/blend/{a[0]}.blend'); print('SAVED',S.frame_end)
