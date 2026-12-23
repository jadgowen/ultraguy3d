# The test shot: UltraGuy lands on a beach at dawn, and out at sea CULL opens its eye. Builds film/shot.blend.
import bpy, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion, noise
W=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(W),'blender/ultraguy-vanguard.blend'))
S=bpy.context.scene; S.render.fps=24; S.render.motion_blur_position='CENTER'; S.frame_start=1; S.frame_end=192
HIT=24
smooth=lambda a,b,x:(lambda k:k*k*(3-2*k))(max(0,min(1,(x-a)/(b-a))))
rig=bpy.data.objects['Ultraguy Rig']
for o in list(bpy.data.objects):
    if o.type in('LIGHT','CAMERA') or any(c.name.startswith('Guides') for c in o.users_collection): bpy.data.objects.remove(o)
# ---------- materials
def nodes(m):
    m.use_nodes=True; t=m.node_tree; return t,t.nodes,t.links
def new(t,k,x=None,**kw):
    n=t.nodes.new(k)
    for a,b in kw.items(): setattr(n,a,b)
    return n
def math_(t,op,a,b=None,c=None,clamp=False):
    n=t.nodes.new('ShaderNodeMath'); n.operation=op; n.use_clamp=clamp
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        else: t.links.new(v,n.inputs[i])
    return n.outputs[0]
def mixc(t,f,a,b,mode='MIX'):
    n=t.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=mode
    for i,v in ((0,f),(6,a),(7,b)):
        if isinstance(v,(int,float)): n.inputs[i].default_value=v
        elif isinstance(v,(tuple,list)): n.inputs[i].default_value=(*v[:3],1)
        else: t.links.new(v,n.inputs[i])
    return n.outputs[2]
def ntex(t,scale,detail=6,rough=.6,vec=None,out=0):
    n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
    if vec is not None: t.links.new(vec,n.inputs['Vector'])
    return n.outputs[out]
def ramp(t,f,stops):
    n=t.nodes.new('ShaderNodeValToRGB'); e=n.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1) if len(c)==3 else c
    t.links.new(f,n.inputs[0]); return n.outputs[0]
# UltraGuy's paint: metal flake under lacquer, edges rubbed to bare metal, sand and scuffs
for name in ('main','light','metal','metalDark','dark','boots','barrel','rubber'):
    m=bpy.data.materials[name]; t,N,L=nodes(m); p=[n for n in N if n.type=='BSDF_PRINCIPLED'][0]; base=tuple(p.inputs['Base Color'].default_value)[:3]
    g=new(t,'ShaderNodeNewGeometry'); tc=new(t,'ShaderNodeTexCoord').outputs['Object']
    painted=name in('main','light','boots')
    wear=ramp(t,ntex(t,17,10,.78,tc),[(.655,(0,0,0)),(.675,(1,1,1))])
    grime=ramp(t,ntex(t,7,8,.65,tc),[(.35,(.62,.62,.62)),(.65,(1,1,1))])
    c=mixc(t,1.0,base,grime,'MULTIPLY')
    L.new(mixc(t,math_(t,'MULTIPLY',wear,.8 if painted else .35),c,(.55,.55,.57)),p.inputs['Base Color'])
    met=.35 if painted else {'metal':.95,'metalDark':.9,'barrel':.9}.get(name,.2)
    L.new(math_(t,'MAXIMUM',math_(t,'MULTIPLY',wear,.9),met),p.inputs['Metallic'])
    ro={'main':.36,'light':.34,'boots':.42,'metal':.28,'metalDark':.36,'barrel':.3,'dark':.55,'rubber':.75}[name]
    L.new(math_(t,'ADD',ro-.1,math_(t,'MULTIPLY',ntex(t,40,6,.7,tc),.22)),p.inputs['Roughness'])
    if painted: p.inputs['Coat Weight'].default_value=.6; p.inputs['Coat Roughness'].default_value=.12
    b=new(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=.06; b.inputs['Distance'].default_value=.004; L.new(ntex(t,120,4,.6,tc),b.inputs['Height'])
    bv=new(t,'ShaderNodeBevel'); bv.samples=4; bv.inputs['Radius'].default_value=.004; L.new(bv.outputs[0],b.inputs['Normal']); L.new(b.outputs[0],p.inputs['Normal'])
for name,col,k in (('glow',(.03,.55,1),4.5),('visor',(.03,.6,1),6)):
    m=bpy.data.materials[name]; p=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; p.inputs['Emission Color'].default_value=(*col,1); p.inputs['Emission Strength'].default_value=k
barrel=[n for n in bpy.data.materials['barrel'].node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; barrel.inputs['Emission Color'].default_value=(.01,.35,1,1)
for f,v in ((1,0),(150,0),(186,.0)): barrel.inputs['Emission Strength'].default_value=v; barrel.inputs['Emission Strength'].keyframe_insert('default_value',frame=f)

# Haze: whatever's far goes into the dawn
HAZE=(.80,.42,.30); HAZE2=(.30,.30,.42)
def hazed(m,shader,D,strength=.62,low=0.):
    t=m.node_tree; cam=new(t,'ShaderNodeCameraData').outputs['View Distance']; geo=new(t,'ShaderNodeNewGeometry').outputs['Position']; sep=new(t,'ShaderNodeSeparateXYZ'); t.links.new(geo,sep.inputs[0])
    f=math_(t,'SUBTRACT',1,math_(t,'EXPONENT',math_(t,'MULTIPLY',cam,-1/D)))
    if low: # thicker near the water
        k=math_(t,'EXPONENT',math_(t,'MULTIPLY',math_(t,'MAXIMUM',sep.outputs[2],0),-1/low)); w=ntex(t,.05,4,.55,geo); f=math_(t,'MAXIMUM',f,math_(t,'MULTIPLY',k,math_(t,'ADD',.55,math_(t,'MULTIPLY',w,.7)),clamp=True))
    hx=math_(t,'MULTIPLY_ADD',sep.outputs[0],1/160,.5,clamp=True); e=new(t,'ShaderNodeEmission'); t.links.new(mixc(t,hx,(.62,.25,.14),(.17,.14,.24)),e.inputs[0]); e.inputs[1].default_value=strength
    mx=new(t,'ShaderNodeMixShader'); t.links.new(f,mx.inputs[0]); t.links.new(shader,mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); out=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]; t.links.new(mx.outputs[0],out.inputs[0])

# ---------- the performance
PB=rig.pose.bones; REST={b.name:b.bone.matrix_local.to_3x3() for b in PB}
rig.animation_data_clear(); rig.animation_data_create()
for b in PB: b.rotation_mode='QUATERNION'
def R(x=0,y=0,z=0): return Euler((math.radians(x),math.radians(y),math.radians(z)),'XYZ').to_matrix()
T1,T2=.42,.5
def leg(hip,foot):  # front/back plane: thigh and shin angles (from straight down; - is forward), and how far out to the side
    dy=foot[1]-hip[1]; dz=foot[2]-hip[2]; dx=foot[0]-hip[0]; d=min(math.hypot(dy,dz),T1+T2-.004)
    a=math.atan2(dy,-dz); k=math.acos((T1*T1+d*d-T2*T2)/(2*T1*d)); th=a-k
    ky=T1*math.sin(th); kz=-T1*math.cos(th); u=d/ math.hypot(dy,dz); sh=math.atan2(dy*u-ky,-(dz*u-kz)); out=-math.atan2(dx,-dz)
    return math.degrees(th),math.degrees(sh),math.degrees(out)
KNEEL=dict(hy=.33,hz=-.42,hips=(14,0,-6),spine=(56,-6,-10),head=(34,0,-4),uL=(4,-26,0),fL=(-10,-14,0),uR=(48,62,0),fR=(20,74,0),fl=(.2,-.12,0))
STAND=dict(hy=.0,hz=-.035,hips=(0,0,-4),spine=(3,0,-5),head=(2,0,0),uL=(6,-15,0),fL=(-20,-9,0),uR=(8,17,0),fR=(-26,11,0))
AIR=dict(hy=.05,hz=.0,hips=(6,0,-4),spine=(10,0,-8),head=(16,0,-4),uL=(20,-58,0),fL=(-10,-80,0),uR=(30,60,0),fR=(-6,84,0))
mix=lambda a,b,k:{q:(tuple(x+(y-x)*k for x,y in zip(a[q],b[q])) if isinstance(a[q],tuple) else a[q]+(b[q]-a[q])*k) for q in b if q in a}
HX=-.95; FACE_YAW=0
last={}
for f in range(1,193):
    air=smooth(HIT-1,HIT+3,f); up=smooth(58,94,f)
    p=mix(AIR,KNEEL,air) if f<HIT+3 else mix(KNEEL,STAND,up)
    if f<HIT: # he comes in fast
        z=9.5*(1-((f-10)/(HIT-10))**1.0) if f>10 else 9.5+(10-f)*.68
    else: z=0
    sink=0
    if HIT<=f<HIT+16: sink=-.05*math.exp(-(f-HIT)/4)*math.cos((f-HIT)*.7)
    br=math.sin(f*.13)*.8*up
    # he hears it; he looks round
    look=smooth(122,142,f); tw=smooth(126,150,f)
    hip=R(*p['hips']); spine=R(p['spine'][0]+br+tw*1,p['spine'][1],p['spine'][2]+30*tw)
    hip=R(p['hips'][0],p['hips'][1],p['hips'][2]+12*tw)
    head=R(p['head'][0]*(1-look)-9*look,p['head'][1],p['head'][2]+82*look-br)
    flex=smooth(150,176,f)
    G={'hips':hip,'spine':spine,'head':head,
       'upperArmL':R(p['uL'][0]+br,p['uL'][1]-4*flex,22*tw),'foreArmL':R(p['fL'][0]-10*flex,p['fL'][1],22*tw),'upperArmR':R(p['uR'][0]+10*tw-14*flex,p['uR'][1]+4*flex,24*tw),'foreArmR':R(p['fR'][0]-26*flex,p['fR'][1],24*tw)}
    hz=p['hz']+sink; hy=p['hy']
    H=Vector((0,hy,.95+hz))
    if f<HIT:
        k=smooth(12,HIT,f); legs={'L':(-62+18*k,24-14*k,-8),'R':(-14+16*k,70-10*k,9)}
    else:
        fl=(.2,-.12,0); L_=leg(H+hip@Vector((.12,0,-.03)),fl)
        hR=H+hip@Vector((-.12,0,-.03))
        k=smooth(62,88,f); knee=(10,97,8)
        stepz=.10*math.sin(math.pi*k) if 0<k<1 else 0
        tgt=(-.2,.52*(1-k)+.14*k,stepz)
        s=leg(hR,tgt); w=smooth(58,74,f); Rr=tuple(a+(b-a)*w for a,b in zip(knee,s)); legs={'L':L_,'R':Rr}
        if f<HIT+3:
            a=smooth(HIT-1,HIT+1,f); legs={'L':tuple(x+(y-x)*a for x,y in zip((-44,10,-8),L_)),'R':tuple(x+(y-x)*a for x,y in zip((2,60,9),Rr))}
    for q in 'LR':
        th,sh,out=legs[q]; G['thigh'+q]=R(0,out,0)@R(th); G['shin'+q]=R(0,out,0)@R(sh)
    for b in PB:
        g=G[b.name]; gp=G[b.parent.name] if b.parent else Matrix.Identity(3); r=REST[b.name]
        b.matrix_basis=(r.inverted()@(gp.inverted()@g)@r).to_4x4()
        if b.name=='hips': b.location=r.inverted()@Vector((0,hy,hz)); b.keyframe_insert('location',frame=f)
        q=b.rotation_quaternion.copy()
        if b.name in last and last[b.name].dot(q)<0: q.negate(); b.rotation_quaternion=q
        last[b.name]=q; b.keyframe_insert('rotation_quaternion',frame=f)
    rig.rotation_euler=(0,0,math.radians(40)); rig.location=(HX,0,z); rig.keyframe_insert('location',frame=f)

# ---------- the beach
def sandz(x,y):
    v=noise.fractal(Vector((x*.35,y*.35,3)),.9,2.1,4)*.05
    w=x*.35+y*1.15+noise.noise(Vector((x*.5,y*.5,9)))*1.6
    rip=(1-abs(math.sin(w*5.2)))**1.6*.018*max(0,min(1,(3.4-y)/2.5))
    slope=-max(0,y-2.2)*.045
    return v+rip+slope
def grid(name,x0,x1,y0,y1,nx,ny,fz):
    xs=np.linspace(x0,x1,nx); ys=np.linspace(y0,y1,ny); vs=[(x,y,fz(x,y)) for y in ys for x in xs]
    fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.shade_smooth(); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
flat0=sandz(HX,0)
def ground(x,y): # (level where he lands)
    d=math.hypot(x-HX,y); return sandz(x,y)*(1-math.exp(-(d/.55)**2)) 
sand=grid('sand',-9,9,-6.4,9,620,520,ground)
sand.shape_key_add(name='Basis'); cr=sand.shape_key_add(name='crater')
for i,v in enumerate(sand.data.vertices):
    x,y,z=v.co; d=math.hypot(x-HX,(y-.05)); n=noise.fractal(Vector((x*3.1,y*3.1,1)),.8,2,3); r=d+n*.12
    dz=-.03*math.exp(-(r/.5)**4)+.085*math.exp(-((r-.98)/.2)**2)*(1+n*.7)+.012*max(0,math.cos(r*17))*math.exp(-((r-1.6)/.6)**2)
    a=math.atan2(y-.05,x-HX); dz+=.03*max(0,noise.noise(Vector((math.cos(a)*5,math.sin(a)*5,4))))*math.exp(-((r-1.4)/.45)**2)
    cr.data[i].co=(x,y,z+dz)
for f,v in ((HIT-1,0),(HIT+2,1)): cr.value=v; cr.keyframe_insert('value',frame=f)
far=grid('sand far',-90,90,-6.5,12,60,20,lambda x,y:sandz(x,y)-.03-(.35 if abs(x)<8.6 and y<8.6 else 0))
m=bpy.data.materials.new('sand'); t,N,L=nodes(m); p=[n for n in N if n.type=='BSDF_PRINCIPLED'][0]; pos=new(t,'ShaderNodeNewGeometry').outputs['Position']; sep=new(t,'ShaderNodeSeparateXYZ'); L.new(pos,sep.inputs[0])
wet=ramp(t,math_(t,'ADD',math_(t,'MULTIPLY',sep.outputs[1],.1),math_(t,'MULTIPLY',ntex(t,.7,3,.5,pos),.25)),[(.30,(0,0,0)),(.50,(1,1,1))])
gr=mixc(t,ntex(t,420,3,.8,pos),(.36,.24,.15),(.62,.46,.31)); gr=mixc(t,1.0,gr,ramp(t,ntex(t,3,6,.6,pos),[(.3,(.75,.75,.75)),(.7,(1.05,1.02,1))]),'MULTIPLY')
L.new(mixc(t,wet,gr,(.10,.065,.045)),p.inputs['Base Color']); L.new(math_(t,'SUBTRACT',.92,math_(t,'MULTIPLY',wet,.76)),p.inputs['Roughness'])
b=new(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.006; L.new(math_(t,'MULTIPLY',math_(t,'ADD',ntex(t,260,3,.8,pos),math_(t,'MULTIPLY',ntex(t,22,5,.6,pos),2.2)),math_(t,'SUBTRACT',1,math_(t,'MULTIPLY',wet,.85))),b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal'])
sand.data.materials.append(m); far.data.materials.append(m)

# ---------- the sea
sea=bpy.data.objects.new('sea',bpy.data.meshes.new('sea')); S.collection.objects.link(sea); sea.location=(-150,6.0,-.27)
o=sea.modifiers.new('o','OCEAN'); o.geometry_mode='GENERATE'; o.repeat_x=10; o.repeat_y=12; o.resolution=o.viewport_resolution=9; o.spatial_size=30; o.size=1; o.wave_scale=.30; o.wave_scale_min=.02; o.choppiness=.9; o.wind_velocity=5; o.wave_alignment=.4; o.wave_direction=math.radians(250); o.depth=30
for f in (1,192): o.time=f/24*.9; o.keyframe_insert('time',frame=f)
m=bpy.data.materials.new('sea'); t,N,L=nodes(m); p=[n for n in N if n.type=='BSDF_PRINCIPLED'][0]; p.inputs['Base Color'].default_value=(.012,.035,.045,1); p.inputs['Roughness'].default_value=.07; p.inputs['IOR'].default_value=1.33
pos=new(t,'ShaderNodeNewGeometry').outputs['Position']; b=new(t,'ShaderNodeBump'); b.inputs['Strength'].default_value=.35; b.inputs['Distance'].default_value=.05; mp=new(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,2.2,1); L.new(pos,mp.inputs[0])
for f in (1,192): mp.inputs['Location'].default_value=(f*.004,-f*.02,f*.006); mp.inputs['Location'].keyframe_insert('default_value',frame=f)
L.new(ntex(t,1.6,6,.6,mp.outputs[0]),b.inputs['Height']); L.new(b.outputs[0],p.inputs['Normal']); 
q=new(t,'ShaderNodeVectorMath',operation='DISTANCE'); L.new(pos,q.inputs[0]); q.inputs[1].default_value=(15.5,75,-.3); rad=new(t,'ShaderNodeValue').outputs[0]
for f,v in ((1,0),(66,0),(80,9),(100,19),(136,25),(192,28)): rad.default_value=v; rad.keyframe_insert('default_value',frame=f)
fo=math_(t,'MULTIPLY',ramp(t,math_(t,'ADD',math_(t,'MULTIPLY',math_(t,'SUBTRACT',rad,q.outputs['Value']),.09),math_(t,'SUBTRACT',ntex(t,.55,9,.72,mp.outputs[0]),.35)),[(.30,(0,0,0)),(.62,(1,1,1))]),.8)
L.new(mixc(t,fo,(.012,.035,.045),(.75,.72,.72)),p.inputs['Base Color']); L.new(math_(t,'MULTIPLY_ADD',fo,.6,.07),p.inputs['Roughness']); hazed(m,p.outputs[0],260,.5); sea.data.materials.append(m)

# ---------- CULL, as big as a cathedral
before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=W+'/cull.glb'); made=[q for q in bpy.data.objects if q not in before]
root=[q for q in made if q.parent is None][0]; cull=bpy.data.objects.new('CULL',None); S.collection.objects.link(cull); root.parent=cull
K=14; cull.scale=(K,)*3; cull.rotation_euler=(0,0,math.pi-math.radians(9)); 
for f in range(1,193,3):
    u=smooth(46,136,f); cull.location=(15.5,78,-47+35.5*u+math.sin(f*.04)*.25); cull.keyframe_insert('location',frame=f)
img=lambda n,data=True:(lambda i:(setattr(i.colorspace_settings,'name','Non-Color' if data else 'sRGB'),i)[1])(bpy.data.images.load(f'{W}/tex/{n}.png'))
I={n:img(n,n not in('paint','decal')) for n in('paint','bare','normal','rough','decal')}
lin=lambda h:tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/3294 for i in(0,2,4))
for m in {s.material for q in made if q.type=='MESH' for s in q.material_slots}:
    k=m.name.split('_')[1]; t,N,L=nodes(m); N.clear(); out=new(t,'ShaderNodeOutputMaterial'); p=new(t,'ShaderNodeBsdfPrincipled')
    try: m.surface_render_method='DITHERED'
    except Exception: pass
    spec={'frame':('3e414c',.75,.55),'steel':('6e7480',.9,.45),'hull':('22232c',.7,.5),'chrome':('d4d8de',1,.16),'rubber':('0e0f12',0,.7),'dark':('020203',0,1),'glass':('1a0508',.6,.05),'edge':('b8bccc',.4,.4),'decal':('ffffff',.1,.6),'Mesh':('ff2a3a',0,.5),'lens':('08080a',0,.1)}[k]
    p.inputs['Base Color'].default_value=(*lin(spec[0]),1); p.inputs['Metallic'].default_value=spec[1]; p.inputs['Roughness'].default_value=spec[2]
    def im(n,s=1):
        q=new(t,'ShaderNodeTexImage'); q.image=I[n]
        if s!=1: uv=new(t,'ShaderNodeTexCoord'); mp=new(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(s,)*3; L.new(uv.outputs['UV'],mp.inputs[0]); L.new(mp.outputs[0],q.inputs[0])
        return q
    sh=p.outputs[0]
    if k in('frame','steel','hull'):
        bare=im('bare').outputs[0]; L.new(mixc(t,math_(t,'MULTIPLY',bare,.35),mixc(t,1.0,lin(spec[0]),im('paint',3).outputs[0],'MULTIPLY'),(.3,.31,.33)),p.inputs['Base Color'])
        nm=new(t,'ShaderNodeNormalMap'); nm.inputs[0].default_value=.8; L.new(im('normal',3).outputs[0],nm.inputs[1]); L.new(nm.outputs[0],p.inputs['Normal'])
    if k=='decal':
        q=im('decal'); L.new(q.outputs[0],p.inputs['Base Color']); L.new(q.outputs[1],p.inputs['Alpha'])
    if k in('lens','Mesh','glass'):
        p.inputs['Emission Color'].default_value=(1,.12,.10,1) if k!='lens' else (.85,.93,1,1); e=p.inputs['Emission Strength']
        for f,v in {'lens':((1,0),(94,0),(98,3),(103,0.5),(111,2),(126,60),(140,30),(156,26),(180,7),(192,9)),'Mesh':((1,0),(80,0),(82,25),(88,0),(94,0),(96,40),(192,40)),'glass':((1,0),(111,0),(126,1.5),(192,2))}[k]: e.default_value=v; e.keyframe_insert('default_value',frame=f)
        if k=='lens':
            for f,c in ((1,(.85,.93,1,1)),(152,(.85,.93,1,1)),(180,(1,.035,.02,1))): p.inputs['Emission Color'].default_value=c; p.inputs['Emission Color'].keyframe_insert('default_value',frame=f)
    hazed(m,sh,230,.42,low=5)
lens=[q for q in made if q.name.startswith('C_lens')][0]; head=[q for q in made if q.name=='C_head'][0]

# ---------- light
w=S.world or bpy.data.worlds.new('w'); S.world=w; t,N,L=nodes(w); N.clear(); out=new(t,'ShaderNodeOutputWorld'); bg=new(t,'ShaderNodeBackground'); L.new(bg.outputs[0],out.inputs[0])
d=new(t,'ShaderNodeTexCoord').outputs['Generated']; sep=new(t,'ShaderNodeSeparateXYZ'); L.new(d,sep.inputs[0]); z=sep.outputs[2]
sky=ramp(t,math_(t,'MAXIMUM',z,0),[(0,(.62,.20,.08)),(.04,(.48,.15,.09)),(.11,(.24,.10,.14)),(.22,(.075,.07,.16)),(.5,(.018,.03,.085)),(1,(.006,.011,.04))])
SUN=Vector((-.40,1,.055)).normalized()
dv=new(t,'ShaderNodeVectorMath',operation='DOT_PRODUCT'); L.new(d,dv.inputs[0]); dv.inputs[1].default_value=SUN; c=math_(t,'MAXIMUM',dv.outputs['Value'],0)
gl=mixc(t,1.0,(1,.55,.22),mixc(t,1.0,ramp(t,math_(t,'MULTIPLY_ADD',math_(t,'POWER',c,120),.55,math_(t,'MULTIPLY',math_(t,'POWER',c,18),.45)),[(0,(0,0,0)),(1,(1,1,1))]),(.95,.95,.95),'MULTIPLY'),'MULTIPLY'); sky=mixc(t,1.0,sky,gl,'ADD')
disc=mixc(t,1.0,(1,.72,.40),ramp(t,c,[(.99984,(0,0,0)),(.99992,(1,1,1))]),'MULTIPLY'); 
# streaks of cloud, lit from under
dz=math_(t,'MAXIMUM',z,.03); cv=new(t,'ShaderNodeCombineXYZ'); L.new(math_(t,'DIVIDE',sep.outputs[0],dz),cv.inputs[0]); L.new(math_(t,'DIVIDE',sep.outputs[1],dz),cv.inputs[1]); mp=new(t,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.16,.42,1); mp.inputs['Rotation'].default_value=(0,0,.25); L.new(cv.outputs[0],mp.inputs[0])
cl=ramp(t,ntex(t,1.0,9,.62,mp.outputs[0]),[(.48,(0,0,0)),(.68,(1,1,1))]); cl=math_(t,'MULTIPLY',cl,math_(t,'MULTIPLY',math_(t,'MULTIPLY_ADD',z,9,-.25,clamp=True),.8)); 
lit=ramp(t,math_(t,'MAXIMUM',z,0),[(0,(.95,.34,.13)),(.16,(.62,.18,.13)),(.42,(.13,.075,.14))]); sky=mixc(t,cl,sky,lit); sky=mixc(t,1.0,sky,mixc(t,1.0,disc,(9,9,9),'MULTIPLY'),'ADD'); L.new(sky,bg.inputs[0]); bg.inputs[1].default_value=.85
def lamp(kind,name,loc,energy,col,**kw):
    l=bpy.data.lights.new(name,kind); l.energy=energy; l.color=col
    for a,v in kw.items(): setattr(l,a,v)
    q=bpy.data.objects.new(name,l); q.location=loc; S.collection.objects.link(q); return q
sun=lamp('SUN','sun',(0,0,9),7.5,(1,.55,.27),angle=.02); sun.rotation_euler=Vector((-.40,1,.13)).normalized().to_track_quat('Z','Y').to_euler()
fill=lamp('AREA','fill',(2.6,-5.5,3.4),38,(.55,.68,1),size=4); fill.rotation_euler=(Vector((2.6,-5.5,3.4))-Vector((HX,0,1))).to_track_quat('Z','Y').to_euler()
key=lamp('AREA','kicker',(-4.6,-1.2,2.0),75,(1,.66,.42),size=1.6); key.rotation_euler=(Vector((-4.6,-1.2,2.0))-Vector((HX,0,1.1))).to_track_quat('Z','Y').to_euler()
eye=lamp('SPOT','eye',(5.4,8.5,5.6),0,(.85,.93,1),spot_size=1.0,spot_blend=1.0,shadow_soft_size=.35); eye.rotation_euler=(Vector((5.4,8.5,5.6))-Vector((HX+.6,0,.7))).to_track_quat('Z','Y').to_euler()
for f,v in ((1,0),(111,0),(126,9000),(140,4600),(192,7000)): eye.data.energy=v; eye.data.keyframe_insert('energy',frame=f)
for f,c in ((152,(.85,.93,1)),(180,(1,.16,.11))): eye.data.color=c; eye.data.keyframe_insert('color',frame=f)

# ---------- the camera
cd=bpy.data.cameras.new('cam'); cam=bpy.data.objects.new('cam',cd); S.collection.objects.link(cam); S.camera=cam; cd.lens=26; cd.sensor_width=36; cd.clip_end=2000; cd.clip_start=.05
cd.dof.use_dof=True; cd.dof.aperture_fstop=2.0; cd.dof.aperture_blades=7
rnd=random.Random(4)
for f in range(1,193):
    a=smooth(40,150,f); push=f/192
    P=Vector((.35-.25*a,-4.75+.25*push,  .34+.42*a)); A=Vector((.35-.1*a,4,1.42+.50*a))
    if f<HIT: A=A+Vector((-.1,0,.45*(1-smooth(12,HIT,f))))
    k=math.exp(-(f-HIT)/6)*(f>=HIT)+.22*smooth(108,124,f)*math.exp(-max(0,f-126)/14); s=f*1.9
    A+=Vector((math.sin(s*1.3),0,math.cos(s*1.7)))*.13*k; P+=Vector((math.sin(s*1.1+1),0,abs(math.cos(s*1.45))))*.03*k
    A+=Vector((noise.noise(Vector((f*.03,1,1))),0,noise.noise(Vector((f*.03,7,1)))))*.05
    cam.location=P; cam.rotation_euler=(P-A).to_track_quat('Z','Y').to_euler(); cam.keyframe_insert('location',frame=f); cam.keyframe_insert('rotation_euler',frame=f)
    cd.dof.focus_distance=max(1,abs(P.y)); cd.dof.keyframe_insert('focus_distance',frame=f)

# ---------- sand thrown up: each grain where it'd be by now (worked out, not simulated: any frame, any order)
def burst(name,n,seed,f0,speed,size,mat):
    r=np.random.default_rng(seed); a=r.uniform(0,2*np.pi,n); el=np.radians(np.clip(r.normal(52,17,n),12,86)); sp=speed*r.uniform(.25,1,n)**1.1
    v=np.stack([np.cos(a)*np.cos(el)*sp,np.sin(a)*np.cos(el)*sp,np.sin(el)*sp],1); rad=r.uniform(.15,.75,n); p=np.stack([HX+np.cos(a)*rad,np.sin(a)*rad,np.full(n,.02)],1)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in p],[],[]); at=me.attributes.new('v','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',v.astype(np.float32).ravel()); at=me.attributes.new('s','FLOAT','POINT'); at.data.foreach_set('value',(size*r.uniform(.35,1,n)**2).astype(np.float32))
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); g=bpy.data.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=g.nodes; L=g.links; gi=N.new('NodeGroupInput'); go=N.new('NodeGroupOutput'); st=N.new('GeometryNodeInputSceneTime')
    tm=math_(g,'MAXIMUM',math_(g,'DIVIDE',math_(g,'SUBTRACT',st.outputs['Frame'],f0),24),0)
    def attr(nm,ty): q=N.new('GeometryNodeInputNamedAttribute'); q.data_type=ty; q.inputs[0].default_value=nm; return q.outputs[0]
    # (drag: it slows as it goes)
    dt=math_(g,'DIVIDE',math_(g,'SUBTRACT',1,math_(g,'EXPONENT',math_(g,'MULTIPLY',tm,-1.1))),1.1)
    sc=N.new('ShaderNodeVectorMath'); sc.operation='SCALE'; L.new(attr('v','FLOAT_VECTOR'),sc.inputs[0]); L.new(dt,sc.inputs['Scale']); gv=N.new('ShaderNodeCombineXYZ'); L.new(math_(g,'MULTIPLY',math_(g,'MULTIPLY',tm,tm),-4.4),gv.inputs[2]); ad=N.new('ShaderNodeVectorMath'); L.new(sc.outputs[0],ad.inputs[0]); L.new(gv.outputs[0],ad.inputs[1])
    sp_=N.new('GeometryNodeSetPosition'); L.new(gi.outputs[0],sp_.inputs[0]); L.new(ad.outputs[0],sp_.inputs['Offset']); mp_=N.new('GeometryNodeMeshToPoints'); L.new(sp_.outputs[0],mp_.inputs[0])
    ps=N.new('GeometryNodeInputPosition'); sx=N.new('ShaderNodeSeparateXYZ'); L.new(ps.outputs[0],sx.inputs[0]); live=math_(g,'MULTIPLY',math_(g,'GREATER_THAN',tm,.001),math_(g,'GREATER_THAN',sx.outputs[2],-.03)); L.new(math_(g,'MULTIPLY',attr('s','FLOAT'),live),mp_.inputs['Radius'])
    sm=N.new('GeometryNodeSetMaterial'); sm.inputs['Material'].default_value=mat; L.new(mp_.outputs[0],sm.inputs[0]); L.new(sm.outputs[0],go.inputs[0]); o.modifiers.new('g','NODES').node_group=g; return o
gm=bpy.data.materials.new('grain'); t,N,L=nodes(gm); p=[n for n in N if n.type=='BSDF_PRINCIPLED'][0]; p.inputs['Base Color'].default_value=(.52,.36,.22,1); p.inputs['Roughness'].default_value=.9; p.inputs['Subsurface Weight'].default_value=0
burst('grains',26000,1,HIT,6.2,.0085,gm); burst('clods',500,2,HIT,4.6,.028,gm)
# ...and the dust off it: soft puffs, turned to the camera
puff=[]
dm=bpy.data.materials.new('dust'); dm.surface_render_method='BLENDED'; t,N,L=nodes(dm); N.clear(); out=new(t,'ShaderNodeOutputMaterial'); tc=new(t,'ShaderNodeTexCoord'); oi=new(t,'ShaderNodeObjectInfo'); ln=new(t,'ShaderNodeVectorMath',operation='LENGTH'); L.new(tc.outputs['Object'],ln.inputs[0])
va=new(t,'ShaderNodeVectorMath'); L.new(tc.outputs['Object'],va.inputs[0]); cx=new(t,'ShaderNodeCombineXYZ'); L.new(math_(t,'MULTIPLY',oi.outputs['Random'],40),cx.inputs[2]); L.new(cx.outputs[0],va.inputs[1])
al=math_(t,'MULTIPLY',ramp(t,math_(t,'ADD',ln.outputs['Value'],math_(t,'MULTIPLY',math_(t,'SUBTRACT',ntex(t,1.5,6,.62,va.outputs[0]),.5),1.3)),[(.1,(1,1,1)),(.85,(0,0,0))]),ramp(t,ln.outputs['Value'],[(.55,(1,1,1)),(.98,(0,0,0))])); al=math_(t,'MULTIPLY',al,oi.outputs['Alpha'])
tr=new(t,'ShaderNodeBsdfTransparent'); em=new(t,'ShaderNodeEmission'); em.inputs[0].default_value=(1,.45,.22,1); em.inputs[1].default_value=.26; df=new(t,'ShaderNodeBsdfTranslucent'); df.inputs[0].default_value=(.75,.55,.38,1); ad=new(t,'ShaderNodeAddShader'); L.new(em.outputs[0],ad.inputs[0]); L.new(df.outputs[0],ad.inputs[1]); mx=new(t,'ShaderNodeMixShader'); L.new(al,mx.inputs[0]); L.new(tr.outputs[0],mx.inputs[1]); L.new(ad.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],out.inputs[0])
disc_=bpy.data.meshes.new('puff'); disc_.from_pydata([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[],[(0,1,2,3)]); disc_.materials.append(dm)
for i in range(34):
    a=i/34*6.283+rnd.uniform(-.1,.1); q=bpy.data.objects.new(f'puff{i}',disc_); S.collection.objects.link(q); q.visible_shadow=False; big=rnd.uniform(.55,1.15); reach=rnd.uniform(1.0,2.5); h=rnd.uniform(.05,.75); spin=rnd.uniform(-.5,.5); base=rnd.uniform(0,6.28); peak=rnd.uniform(.32,.62)
    for f in [1,HIT-1,HIT]+list(range(HIT+1,HIT+16,2))+list(range(HIT+16,HIT+104,8)):
        u=max(0,(f-HIT)/24); g=1-math.exp(-u*2.6); q.location=(HX+math.cos(a)*reach*g+u*.12,math.sin(a)*reach*.9*g,.12+h*g+u*.10); s=.12+big*g*.9+u*.12; q.scale=(s,s,s)
        q.color=(1,1,1,0 if f<HIT else peak*min(1,u*14+.4)*math.exp(-u*1.05)*(1-smooth(HIT+50,HIT+90,f))); q.rotation_euler=(math.radians(88),0,0); q.rotation_euler.rotate_axis('Z',base+spin*u)
        for c_ in('location','scale','rotation_euler','color'): q.keyframe_insert(c_,frame=f)

# ---------- the eye's glare in the air: a halo, and a beam
def glowmat(name,shape):
    m=bpy.data.materials.new(name); m.surface_render_method='BLENDED'; t,N,L=nodes(m); N.clear(); out=new(t,'ShaderNodeOutputMaterial'); e=new(t,'ShaderNodeEmission'); tr=new(t,'ShaderNodeBsdfTransparent'); ad=new(t,'ShaderNodeAddShader'); L.new(e.outputs[0],ad.inputs[0]); L.new(tr.outputs[0],ad.inputs[1]); L.new(ad.outputs[0],out.inputs[0]); v=new(t,'ShaderNodeValue'); L.new(math_(t,'MULTIPLY',shape(t),v.outputs[0]),e.inputs[1])
    for f,c in ((152,(.75,.88,1,1)),(180,(1,.03,.015,1))): e.inputs[0].default_value=c; e.inputs[0].keyframe_insert('default_value',frame=f)
    return m,v.outputs[0]
def halo(t):
    q=new(t,'ShaderNodeVectorMath',operation='LENGTH'); t.links.new(new(t,'ShaderNodeTexCoord').outputs['Object'],q.inputs[0]); r=q.outputs['Value']; return math_(t,'MULTIPLY',math_(t,'DIVIDE',math_(t,'SUBTRACT',1,r,clamp=True),math_(t,'ADD',math_(t,'MULTIPLY',math_(t,'MULTIPLY',r,r),110),1)),math_(t,'SUBTRACT',1,r,clamp=True))
hm,hv=glowmat('halo',halo); me=bpy.data.meshes.new('halo'); me.from_pydata([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[],[(0,1,2,3)]); me.materials.append(hm); hq=bpy.data.objects.new('halo',me); S.collection.objects.link(hq); hq.scale=(34,34,34); hq.rotation_euler=(math.pi/2,0,0); hq.visible_shadow=False
for f,v in ((1,0),(94,0),(98,.12),(103,0),(111,.05),(124,1.7),(134,.7),(156,.65),(192,1.0)): hv.default_value=v; hv.keyframe_insert('default_value',frame=f)
def beam(t):
    tc=new(t,'ShaderNodeTexCoord').outputs['Generated']; s_=new(t,'ShaderNodeSeparateXYZ'); t.links.new(tc,s_.inputs[0]); lw=new(t,'ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; f_=math_(t,'POWER',math_(t,'SUBTRACT',1,lw.outputs['Facing']),3.); return math_(t,'MULTIPLY',f_,math_(t,'POWER',s_.outputs[2],1.6))
bm_,bv_=glowmat('beam',beam); bpy.context.view_layer.update()
import bmesh
S.frame_set(136); dg=bpy.context.evaluated_depsgraph_get(); 0
for f,v in ((1,.35),(93,.35),(98,.6),(103,.35),(111,.4),(120,1.35),(130,1.12),(192,1.12)): lens.scale=(v,)*3; lens.keyframe_insert('scale',frame=f)
from bpy_extras.object_utils import world_to_camera_view as wtc
bad=set()
for f in range(118,193,4):
    S.frame_set(f)
    for q in made:
        if q.name.startswith('C_bit'):
            c_=wtc(S,cam,q.matrix_world.translation)
            if c_.x<.37 and c_.y>.3: bad.add(q)
for q in bad:
    for k_ in [q]+list(q.children_recursive): k_.hide_render=True
print('HID',len(bad)); S.frame_set(136); dg=bpy.context.evaluated_depsgraph_get()
LP=lens.evaluated_get(dg).matrix_world.translation.copy(); print('LENS',LP,'HEAD',head.evaluated_get(dg).matrix_world.translation)
bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=False,segments=96,radius1=9,radius2=2.0,depth=1); me=bpy.data.meshes.new('beam'); bm.to_mesh(me); me.shade_smooth(); me.materials.append(bm_); bq=bpy.data.objects.new('beam',me); S.collection.objects.link(bq); bq.visible_shadow=False
to=Vector((HX+3,12,.5)); dr=LP-to; bq.scale=(1,1,dr.length); bq.location=(LP+to)/2; bq.rotation_euler=dr.to_track_quat('Z','Y').to_euler()
for f,v in ((1,0),(113,0),(126,.30),(140,.16),(192,.22)): bv_.default_value=v; bv_.keyframe_insert('default_value',frame=f)
for f in range(1,193,3):
    S.frame_set(f); q=lens.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.translation; hq.location=q+Vector((0,-8,0)); hq.keyframe_insert('location',frame=f)

# ---------- how it's filmed
r=S.render; r.engine='BLENDER_EEVEE'; r.use_motion_blur=True; r.motion_blur_shutter=.5; r.resolution_x=3840; r.resolution_y=1608; r.resolution_percentage=100; r.use_persistent_data=True
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d_ in pr.devices: d_.use=d_.type=='METAL'
c=S.cycles; c.device='GPU'; c.samples=64; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=3; c.transparent_max_bounces=48; c.transmission_bounces=2; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False
S.eevee.use_raytracing=True; S.eevee.ray_tracing_options.resolution_scale='2'; S.eevee.taa_render_samples=32; S.eevee.shadow_ray_count=1; S.eevee.shadow_step_count=8
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
r.image_settings.file_format='PNG'; r.image_settings.color_depth='16'
try:
    ng=bpy.data.node_groups.new('finish','CompositorNodeTree'); S.compositing_node_group=ng; ng.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); rl=ng.nodes.new('CompositorNodeRLayers'); gl=ng.nodes.new('CompositorNodeGlare'); print('GLARE',[(i.name,i.type) for i in gl.inputs]); go=ng.nodes.new('NodeGroupOutput')
    gl.inputs['Type'].default_value='Bloom'; gl.inputs['Threshold'].default_value=2.2; gl.inputs['Strength'].default_value=.13; gl.inputs['Size'].default_value=.75
    ld=ng.nodes.new('CompositorNodeLensdist'); print('LENS',[i.name for i in ld.inputs]); ld.inputs['Dispersion'].default_value=.006; ld.inputs['Distortion'].default_value=.004
    ng.links.new(rl.outputs[0],gl.inputs['Image']); ng.links.new(gl.outputs[0],go.inputs[0]); r.use_compositing=True
except Exception as e: print('COMP FAIL',repr(e))
bpy.ops.wm.save_as_mainfile(filepath=W+'/shot.blend'); print('SAVED')
