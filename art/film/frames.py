import bpy,sys,time
a=sys.argv[sys.argv.index('--')+1:]; S=bpy.context.scene; out=a[0]; S.render.resolution_percentage=int(a[1])
fr=[int(x) for x in a[2:]] if ':' not in a[2] else list(range(*map(int,a[2].split(':'))))
import os
for f in fr:
    p=f'{out}/{f:04d}.png'
    if os.path.exists(p) and os.path.getsize(p)>1e5: continue
    S.frame_set(f); S.render.filepath=out+'/part.png'; t=time.time(); bpy.ops.render.render(write_still=True); os.rename(out+'/part.png',p); print('TIME',f,round(time.time()-t,1),flush=True)
