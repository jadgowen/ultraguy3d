# The trailer's scenes: a place filmed in the game (glb/<name>.glb, .json by it), lit and shot again here. blender -b --python tl.py -- <shot> [preview frames...]
import bpy, math, sys, os, random, json, bmesh
from mathutils import Vector, Matrix, Euler, Quaternion, noise
W=os.path.dirname(os.path.abspath(__file__)); G=W+'/glb'; HERO=os.path.join(os.path.dirname(W),'blender/ultraguy-vanguard.blend')
smooth=lambda a,b,x:(lambda k:k*k*(3-2*k))(max(0,min(1,(x-a)/(b-a))))
V3=lambda p:Vector((p[0],-p[2],p[1]))   # the game's x,y,z to Blender's
def srgb(h): return tuple((lambda v:((v+.055)/1.055)**2.4 if v>.04 else v/12.92)(int(h[i:i+2],16)/255) for i in(0,2,4))
def new(t,k,**kw):
    n=t.nodes.new(k)
    for a,b in kw.items(): setattr(n,a,b)
    return n
def M_(t,op,a,b=None,c=None,clamp=False):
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
def ntex(t,scale,detail=5,rough=.6,vec=None):
    n=new(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
    if vec is not None: t.links.new(vec,n.inputs['Vector'])
    return n.outputs[0]
def ramp(t,f,stops):
    n=new(t,'ShaderNodeValToRGB'); e=n.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1)
    t.links.new(f,n.inputs[0]); return n.outputs[0]

def begin(frames):
    bpy.ops.wm.open_mainfile(filepath=HERO); S=bpy.context.scene; S.render.fps=24; S.frame_start=1; S.frame_end=frames
    for o in list(bpy.data.objects):
        if o.type in('LIGHT','CAMERA') or any(c.name.startswith('Guides') for c in o.users_collection): bpy.data.objects.remove(o)
    return S

def heropaint(glow=5):
    for name in ('main','light','metal','metalDark','dark','boots','barrel','rubber'):
        m=bpy.data.materials[name]; m.use_nodes=True; t=m.node_tree; L=t.links; p=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED'][0]; base=tuple(p.inputs['Base Color'].default_value)[:3]; tc=new(t,'ShaderNodeTexCoord').outputs['Object']
        painted=name in('main','light','boots'); wear=ramp(t,ntex(t,17,10,.78,tc),[(.655,(0,0,0)),(.675,(1,1,1))]); grime=ramp(t,ntex(t,7,8,.65,tc),[(.35,(.62,.62,.62)),(.65,(1,1,1))])
        L.new(mixc(t,M_(t,'MULTIPLY',wear,.8 if painted else .35),mixc(t,1.0,base,grime,'MULTIPLY'),(.55,.55,.57)),p.inputs['Base Color'])
        L.new(M_(t,'MAXIMUM',M_(t,'MULTIPLY',wear,.9),.35 if painted else {'metal':.95,'metalDark':.9,'barrel':.9}.get(name,.2)),p.inputs['Metallic'])
        ro={'main':.36,'light':.34,'boots':.42,'metal':.28,'metalDark':.36,'barrel':.3,'dark':.55,'rubber':.75}[name]; L.new(M_(t,'ADD',ro-.1,M_(t,'MULTIPLY',ntex(t,40,6,.7,tc),.22)),p.inputs['Roughness'])
        if painted: p.inputs['Coat Weight'].default_value=.6; p.inputs['Coat Roughness'].default_value=.12
        if name=='barrel': p.inputs['Emission Strength'].default_value=0
    for name,col,k in (('glow',(.03,.55,1),glow),('visor',(.03,.6,1),glow*1.3)):
        p=[n for n in bpy.data.materials[name].node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; p.inputs['Emission Color'].default_value=(*col,1); p.inputs['Emission Strength'].default_value=k

def haze(m,col,near,D,much=1.0):
    t=m.node_tree; out=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]
    if not out.inputs[0].links: return
    sh=out.inputs[0].links[0].from_socket; cam=new(t,'ShaderNodeCameraData').outputs['View Distance']
    f=M_(t,'MULTIPLY',M_(t,'SUBTRACT',1,M_(t,'EXPONENT',M_(t,'MULTIPLY',M_(t,'MAXIMUM',M_(t,'SUBTRACT',cam,near),0),-1/D))),much)
    e=new(t,'ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); mx=new(t,'ShaderNodeMixShader'); t.links.new(f,mx.inputs[0]); t.links.new(sh,mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],out.inputs[0])

def place(name,start,glow=1.0,edge=.018,hide=()):
    """The game's place, from `start` seconds into what was filmed of it."""
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{G}/{name}.glb',import_shading='NORMALS'); made=[o for o in bpy.data.objects if o not in before]
    for a in bpy.data.actions:
        if a.users and a.name.startswith('a'): pass
    acts=set()
    for o in made:
        ad=o.animation_data
        if not ad: continue
        for tr in list(ad.nla_tracks):
            tr.mute=True
        if ad.action and ad.action not in acts:
            acts.add(ad.action)
            for fc in fcurves(ad.action,ad):
                for k in fc.keyframe_points: k.co.x-=start*24-1; k.handle_left.x-=start*24-1; k.handle_right.x-=start*24-1; k.interpolation='LINEAR'
    done=set()
    for o in made:
        if o.type!='MESH': continue
        me=o.data
        if me in done: continue
        done.add(me)
        if len(me.vertices)<30000 and edge:
            bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4)
            for e in bm.edges: e.smooth=len(e.link_faces)==2 and e.calc_face_angle(0)<.6
            for f in bm.faces: f.smooth=True
            bm.to_mesh(me); bm.free()
            if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
    for o in made:
        if o.type=='MESH' and edge and len(o.data.polygons)<6000 and len(o.data.polygons)>1:
            s=max(1e-3,sum(abs(q) for q in o.matrix_world.to_scale())/3); b=o.modifiers.new('b','BEVEL'); b.width=edge/s; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=.6; b.harden_normals=True; b.use_clamp_overlap=True
    for m in {s.material for o in made if o.type=='MESH' for s in o.material_slots if s.material}:
        t=m.node_tree; p=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED']
        if not p: continue
        p=p[0]; q=dict((k[0],k[1:]) for k in m.name.split('.0')[0].split('_')[2:] if k); 
        parts=m.name.split('_'); basic=parts[1]=='basic'; em=float(parts[2][1:]) if len(parts)>2 else 0; vc=len(parts)>3 and parts[3].startswith('v1')
        bc=p.inputs['Base Color']; src=bc.links[0].from_socket if bc.links else tuple(bc.default_value)[:3]
        geo=new(t,'ShaderNodeNewGeometry').outputs['Position']
        if vc and not any(n.type in('VERTEX_COLOR','ATTRIBUTE') for n in t.nodes): a=new(t,'ShaderNodeVertexColor'); src=mixc(t,1.0,src,a.outputs[0],'MULTIPLY')
        if not basic: src=mixc(t,1.0,src,ramp(t,ntex(t,.35,6,.65,geo),[(.3,(.72,.70,.68)),(.7,(1.05,1.04,1.02))]),'MULTIPLY')
        if isinstance(src,tuple): bc.default_value=(*src,1)
        else: t.links.new(src,bc)
        if basic:
            if isinstance(src,tuple): p.inputs['Emission Color'].default_value=(*src,1)
            else: t.links.new(src,p.inputs['Emission Color'])
            p.inputs['Emission Strength'].default_value=1.0*glow; bc.default_value=(0,0,0,1)
            for l in list(bc.links): t.links.remove(l)
        elif p.inputs['Emission Strength'].default_value>0 and (p.inputs['Emission Color'].links or max(tuple(p.inputs['Emission Color'].default_value)[:3])>.002): p.inputs['Emission Strength'].default_value=em*1.6*glow
        r=p.inputs['Roughness']
        if not r.links and not basic: t.links.new(M_(t,'ADD',max(.08,r.default_value-.16),M_(t,'MULTIPLY',ntex(t,6,6,.7,geo),.3)),r)
        if p.inputs['Alpha'].links or p.inputs['Alpha'].default_value<.99: m.surface_render_method='BLENDED'
    return made
def fcurves(a,ad):
    try: return list(a.fcurves)
    except Exception: pass
    out=[]
    for l in a.layers:
        for s in l.strips:
            for cb in s.channelbags: out+=list(cb.fcurves)
    return out

# ---------- him
def R(x=0,y=0,z=0): return Euler((math.radians(x),math.radians(y),math.radians(z)),'XYZ').to_matrix()
T1,T2=.42,.5
def leg(hip,foot):
    dy=foot[1]-hip[1]; dz=foot[2]-hip[2]; dx=foot[0]-hip[0]; d=min(math.hypot(dy,dz),T1+T2-.004); a=math.atan2(dy,-dz); k=math.acos(max(-1,min(1,(T1*T1+d*d-T2*T2)/(2*T1*d)))); th=a-k; ky=T1*math.sin(th); kz=-T1*math.cos(th); u=d/math.hypot(dy,dz); sh=math.atan2(dy*u-ky,-(dz*u-kz)); return math.degrees(th),math.degrees(sh),math.degrees(-math.atan2(dx,-dz))
def stand(f,p): 
    b=math.sin(f*.13)*.9; H=Vector((0,0,.915)); hip=R(0,0,-4); q={'hips':hip,'spine':R(3+b,0,-5),'head':R(2-b,0,p.get('look',0)),'uL':R(6+b,-15),'fL':R(-20,-9),'uR':R(8,17),'fR':R(-26,11)}
    for s,x in(('L',.2),('R',-.2)): q['leg'+s]=leg(H+hip@Vector((.12 if s=='L' else -.12,0,-.03)),(x,-.12 if s=='L' else .14,0))
    return q,Vector((0,0,-.035))
def run(f,p):
    w=f/24*p.get('rate',2.9)*math.pi; s=math.sin(w); c=math.cos(w); up=abs(math.cos(w))*.07; q={'hips':R(12,0,8*s),'spine':R(20,0,-14*s),'head':R(4,0,p.get('look',0)),'uL':R(20+46*s,-14),'fL':R(-66+30*s,-6),'uR':R(20-46*s,14),'fR':R(-66-30*s,6)}
    for k,g in(('L',-1),('R',1)):
        ph=s*g; lift=max(0,c*g); th=-10-46*ph; q['leg'+k]=(th,th+22+68*lift,-3 if k=='L' else 3)
    return q,Vector((0,0,-.06+up))
def aim(f,p):   # planted, cannon (his right arm) out ahead of him, kicking as it goes off
    b=math.sin(f*.13)*.8; sh=p.get('shots',()); kick=max([math.exp(-(f-s)/3.2) for s in sh if f>=s] or [0]); H=Vector((0,.02,.80)); hip=R(4,0,-28); q={'hips':hip,'spine':R(9+b-7*kick,0,-20),'head':R(3,0,0),'uL':R(-30+b,-24),'fL':R(-72,20),'uR':R(-82+b-10*kick+p.get('tilt',0),6,0),'fR':R(-88+b-16*kick+p.get('tilt',0),0,0)}
    for s,x,y in(('L',.26,-.38),('R',-.26,.36)): q['leg'+s]=leg(H+hip@Vector((.12 if s=='L' else -.12,0,-.03)),(x,y,0))
    return q,Vector((0,.02+.05*kick,-.15))
def leap(f,p):
    k=f/p.get('n',48); q={'hips':R(16,0,-14),'spine':R(18+6*k,0,-16),'head':R(-4,0,p.get('look',0)),'uL':R(48,-52),'fL':R(8,-66),'uR':R(-86,8),'fR':R(-92,2)}; q['legL']=(-68+10*k,30-8*k,-8); q['legR']=(22,96-14*k,7); return q,Vector((0,0,0))
POSES=dict(stand=stand,run=run,aim=aim,leap=leap)
def hero(kind,path,frames,lookat=None,**p):
    """path(f): where his feet are (Blender's), and which way he faces (radians; 0: down -Y)."""
    rig=bpy.data.objects['Ultraguy Rig']; PB=rig.pose.bones; REST={b.name:b.bone.matrix_local.to_3x3() for b in PB}; rig.animation_data_clear(); last={}
    for b in PB: b.rotation_mode='QUATERNION'
    for f in range(0,frames+2):
        q,loc=POSES[kind](f,p); GM={'hips':q['hips'],'spine':q['spine'],'head':q['head'],'upperArmL':q['uL'],'foreArmL':q['fL'],'upperArmR':q['uR'],'foreArmR':q['fR']}
        for s in 'LR': th,sh,o=q['leg'+s]; GM['thigh'+s]=R(0,o,0)@R(th); GM['shin'+s]=R(0,o,0)@R(sh)
        for b in PB:
            g=GM.get(b.name)
            if g is None: continue
            gp=GM[b.parent.name] if b.parent else Matrix.Identity(3); r=REST[b.name]; b.matrix_basis=(r.inverted()@(gp.inverted()@g)@r).to_4x4()
            if b.name=='hips': b.location=r.inverted()@loc; b.keyframe_insert('location',frame=f)
            k=b.rotation_quaternion.copy()
            if b.name in last and last[b.name].dot(k)<0: k.negate(); b.rotation_quaternion=k
            last[b.name]=k; b.keyframe_insert('rotation_quaternion',frame=f)
        at,yaw=path(f); rig.location=at; rig.rotation_euler=(0,0,yaw); rig.keyframe_insert('location',frame=f); rig.keyframe_insert('rotation_euler',frame=f)
    return rig
def nohero():
    r=bpy.data.objects['Ultraguy Rig']
    for o in [r]+list(r.children_recursive): o.hide_render=True

# ---------- light
def sky(S,top,mid,low,sun=None,suncol=(1,.6,.3),glow=.5,k=1.0,cloud=.6,disc=0):
    w=S.world or bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); out=new(t,'ShaderNodeOutputWorld'); bg=new(t,'ShaderNodeBackground'); t.links.new(bg.outputs[0],out.inputs[0]); d=new(t,'ShaderNodeTexCoord').outputs['Generated']; sep=new(t,'ShaderNodeSeparateXYZ'); t.links.new(d,sep.inputs[0]); z=sep.outputs[2]
    c=ramp(t,M_(t,'MAXIMUM',z,0),[(0,low),(.18,mid),(.7,top)])
    if cloud:
        dz=M_(t,'MAXIMUM',z,.03); cv=new(t,'ShaderNodeCombineXYZ'); t.links.new(M_(t,'DIVIDE',sep.outputs[0],dz),cv.inputs[0]); t.links.new(M_(t,'DIVIDE',sep.outputs[1],dz),cv.inputs[1]); cl=ramp(t,ntex(t,.32,9,.62,cv.outputs[0]),[(.46,(0,0,0)),(.7,(1,1,1))]); c=mixc(t,M_(t,'MULTIPLY',cl,M_(t,'MULTIPLY',M_(t,'MULTIPLY_ADD',z,7,-.2,clamp=True),cloud)),c,tuple(min(1,a*.5+b*.75) for a,b in zip(low,suncol)))
    if sun is not None:
        dv=new(t,'ShaderNodeVectorMath',operation='DOT_PRODUCT'); t.links.new(d,dv.inputs[0]); dv.inputs[1].default_value=Vector(sun).normalized(); q=M_(t,'MAXIMUM',dv.outputs['Value'],0); g=M_(t,'ADD',M_(t,'MULTIPLY',M_(t,'POWER',q,90),glow*1.2),M_(t,'MULTIPLY',M_(t,'POWER',q,10),glow*.4))
        cc=new(t,'ShaderNodeCombineXYZ'); [t.links.new(M_(t,'MULTIPLY',g,suncol[i]),cc.inputs[i]) for i in range(3)]; c=mixc(t,1.0,c,cc.outputs[0],'ADD')
        if disc: ds=ramp(t,q,[(.9992,(0,0,0)),(.9995,(1,1,1))]); c=mixc(t,1.0,c,mixc(t,1.0,ds,tuple(disc*x for x in suncol),'MULTIPLY'),'ADD')
    t.links.new(c,bg.inputs[0]); bg.inputs[1].default_value=k
def lamp(S,kind,at,energy,col,to=None,name=None,**kw):
    l=bpy.data.lights.new(name or kind,kind); l.energy=energy; l.color=col
    for a,v in kw.items(): setattr(l,a,v)
    o=bpy.data.objects.new(name or kind,l); o.location=at; S.collection.objects.link(o)
    if to is not None: o.rotation_euler=(Vector(at)-Vector(to)).to_track_quat('Z','Y').to_euler()
    return o
def sunlamp(S,d,e,col,angle=.02): o=lamp(S,'SUN',(0,0,50),e,col,angle=angle); o.rotation_euler=Vector(d).normalized().to_track_quat('Z','Y').to_euler(); return o
def gamelights(S,info,k=1.0,near=None,R_=60,most=10,to=None):
    ls=[l for l in info['lights'] if l['type']=='PointLight' and l['k']>.5 and any(abs(v)>.01 for v in l['pos'])]
    if near is not None: ls=sorted(ls,key=lambda l:(V3(l['pos'])-near).length)[:most]
    for l in ls: lamp(S,'POINT',V3(l['pos']),l['k']*38*k,l['col'],shadow_soft_size=.2)

# ---------- the camera: at P(f), looking at A(f)
def camera(S,P,A,frames,lens=35,fstop=2.8,focus=None,shake=.04,hits=(),roll=None):
    cd=bpy.data.cameras.new('cam'); cam=bpy.data.objects.new('cam',cd); S.collection.objects.link(cam); S.camera=cam; cd.lens=lens(0) if callable(lens) else lens; cd.sensor_width=36; cd.clip_end=3000; cd.clip_start=.05; cd.dof.use_dof=fstop>0; cd.dof.aperture_fstop=max(.1,fstop)
    for f in range(0,frames+2):
        p=Vector(P(f)); a=Vector(A(f)); D=(a-p).length; k=max([math.exp(-(f-h)/5) for h in hits if f>=h] or [0])
        n=Vector((noise.noise(Vector((f*.045,1,1))),noise.noise(Vector((f*.045,9,1))),noise.noise(Vector((f*.045,5,1)))))*shake+Vector((math.sin(f*2.5),math.cos(f*3.1),math.sin(f*2.1+1)))*.028*k; a=a+n*D
        cam.location=p; q=(p-a).to_track_quat('Z','Y'); 
        if roll: q=q@Quaternion((0,0,1),roll(f))
        cam.rotation_euler=q.to_euler('XYZ',cam.rotation_euler); cam.keyframe_insert('location',frame=f); cam.keyframe_insert('rotation_euler',frame=f)
        if callable(lens): cd.lens=lens(f); cd.keyframe_insert('lens',frame=f)
        cd.dof.focus_distance=max(.3,(Vector(focus(f))-p).length if focus else D); cd.dof.keyframe_insert('focus_distance',frame=f)
    return cam

def finish(S,exposure=.3,bloom=.14,samples=32,look='AgX - Medium High Contrast'):
    r=S.render; r.engine='BLENDER_EEVEE'; r.use_motion_blur=True; r.motion_blur_shutter=.5; S.render.motion_blur_position='CENTER'; r.resolution_x=3840; r.resolution_y=1608; r.resolution_percentage=100; r.use_persistent_data=True
    S.eevee.use_raytracing=True; S.eevee.ray_tracing_options.resolution_scale='2'; S.eevee.taa_render_samples=samples; S.eevee.shadow_ray_count=1; S.eevee.shadow_step_count=8
    S.view_settings.view_transform='AgX'; S.view_settings.look=look; S.view_settings.exposure=exposure; r.image_settings.file_format='PNG'; r.image_settings.color_depth='16'
    ng=bpy.data.node_groups.new('finish','CompositorNodeTree'); S.compositing_node_group=ng; ng.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); rl=ng.nodes.new('CompositorNodeRLayers'); gl=ng.nodes.new('CompositorNodeGlare'); go=ng.nodes.new('NodeGroupOutput'); gl.inputs['Type'].default_value='Bloom'; gl.inputs['Threshold'].default_value=1.8; gl.inputs['Strength'].default_value=bloom; gl.inputs['Size'].default_value=.7; ng.links.new(rl.outputs[0],gl.inputs['Image']); ng.links.new(gl.outputs[0],go.inputs[0]); r.use_compositing=True
def allhaze(col,near,D,much=1.0,but=()):
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree and m.name not in but: haze(m,col,near,D,much)
def preview(S,frames,out,pct=25,samples=8):
    S.render.resolution_percentage=pct; S.eevee.taa_render_samples=samples; S.render.image_settings.file_format='JPEG'; S.render.image_settings.color_depth='8'; S.render.use_motion_blur=False
    for f in frames: S.frame_set(f); S.render.filepath=f'{out}_{f:03d}.jpg'; bpy.ops.render.render(write_still=True)
info=lambda n:json.load(open(f'{G}/{n}.json'))
