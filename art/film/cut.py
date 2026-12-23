# The trailer, cut to music. python3 cut.py sound | picture [height] | list.   Pictures from out/<shot>/%04d.png (the beach's from frames/)
import sys,subprocess,os,math
W=os.path.dirname(os.path.abspath(__file__)); A=W+'/../../public/audio'; FPS=24; BAR=60/140*4
# (what, from which frame of it, how many frames)
T=[]; t=0
def put(x,a,n,**k):
    global t; T.append(dict(x=x,a=a,n=n,at=t,**k)); t+=n
put('card:one',0,62); put('street',1,96); put('card:two',0,66); put('visor',1,72)
DROP=t   # (the music lands here: every cut after's on a bar, or half of one)
def bar(k): return DROP+round(k*BAR*FPS)
k=0
for x,a,b in (('city',1,2),('vertex',1,1),('edge',7,1),('ray',6,1),('spline',5,1),('fog',1,.875),('scale',10,1.125),('depth',8,.5),('face',12,.5),('clip',20,.5),('normal',14,.5)):
    put(x,a,bar(k+b)-bar(k)); k+=b
QUIET=t; put('home',1,92); BEACH=t; put('beach',1,192); CH=t; put('charge',1,72); LOGO=t; put('logo',1,96,hold=44); END=t
S=lambda f:f/FPS; at={x['x']:x for x in T}
def when(x,f): return S(at[x]['at']+f-at[x]['a'])   # a shot's own frame, in the film
if sys.argv[1]=='list':
    for x in T: print(f"{S(x['at']):6.2f}  {x['x']:10s} {x['n']} frames from {x['a']}")
    print('ends',S(END+44))
if sys.argv[1]=='sound':
    L=S(END+44); I=[]; F=[]
    def add(src,when,vol=1,rate=1,ss=0,dur=None,fi=0,fo=0,extra='',lav=False):
        if when<0: ss-=when; when=0
        i=len(F); I.extend((['-f','lavfi','-i',src] if lav else ['-i',f'{A}/{src}.mp3']))
        c=f'[{i}]aresample=48000,aformat=channel_layouts=stereo,atrim={ss}'+(f':{ss+dur}' if dur else '')+',asetpts=PTS-STARTPTS'
        if rate!=1: c+=f',asetrate={int(48000*rate)},aresample=48000'
        if fi: c+=f',afade=t=in:d={fi}'
        if fo: c+=f',afade=t=out:st={max(0,dur/rate-fo)}:d={fo}'
        F.append(c+(','+extra if extra else '')+f',volume={vol},adelay={int(when*1000)}:all=1[s{i}]')
    sfx=lambda n,w,v=1,r=1,**k: add('sfx_'+n,w,v,r,**k)
    boom=lambda w,v=.8,d=1.8: add(f"aevalsrc='sin(2*PI*(34*t+36*(1-exp(-6*t))/6*2.4))*exp(-2.4*t)':s=48000:d={d}",w,v,lav=True)
    rise=lambda w,d,v=.35: add(f"anoisesrc=c=pink:a=0.6:r=48000:d={d}:seed=4",w,v,lav=True,extra=f"highpass=f=500,volume='pow(t/{d},2.6)':eval=frame")
    # before: wind, a low note, a tune half remembered
    sfx('wind',0,.12,.8,fi=1.5); add(f"aevalsrc='0.3*(sin(2*PI*41*t)+.5*sin(2*PI*61.5*t+sin(2*PI*.3*t)))':s=48000:d=12.6",0,.16,lav=True,fi=2,dur=12.6,fo=2)
    add('music_memories',.3,.55,ss=.08,dur=S(at['card:two']['at'])+1.2,fi=.4,fo=1.6)
    boom(0.15,.14); boom(S(at['card:two']['at']),.4); sfx('glitch',S(at['card:two']['at'])-.12,.25,.7)
    # the visor
    v=at['visor']['at']; sfx('glitch',when('visor',20),.2,1.3); sfx('zap',when('visor',29),.18,.6); sfx('ready',when('visor',34),.45,.6); sfx('chargeShot',when('visor',40),.2,.5); rise(S(DROP)-2.2,2.2,.28)
    add('music_boss_vertex',S(DROP)-4*BAR,1.25,ss=.03,dur=4*BAR+S(QUIET-DROP)+.02,fo=.05)
    boom(S(DROP),1.1); sfx('explode',S(DROP),.6,.7)
    for x in T:
        if DROP<x['at']<QUIET: sfx('whoosh',S(x['at'])-.10,.42,1.15); (boom(S(x['at']),.55,1.0) if x['n']>30 else sfx('punch',S(x['at']),.5,.8))
    for n,fs in dict(vertex=(8,20,32),edge=(18,30),ray=(14,26,38),depth=(12,),face=(16,28),clip=(24,36)).items():
        for f in fs:
            w=when(n,f); 
            if S(at[n]['at'])<=w<S(at[n]['at']+at[n]['n']): sfx('shoot',w,.55); sfx('hit',w+.16,.4)
    sfx('land',when('vertex',20),.8,.7); sfx('land',when('scale',34),.9,.45); sfx('zap',when('spline',14),.4,.7)
    # ...and home
    sfx('whoosh',S(QUIET)-.3,.5,.6); sfx('wind',S(QUIET),.1,.9,fi=.3,dur=3.6,fo=1); sfx('pip_chirp',S(QUIET)+1.0,.45); sfx('pip_chirp',S(QUIET)+2.3,.38,1.12)
    add('music_memories',S(QUIET)+.05,.75,ss=.08,dur=3.9,fi=.3,fo=1.2)
    # the beach has its own (beach-sound.sh)
    i=len(F); I.extend(['-i',W+'/mix.wav']); F.append(f'[{i}]aresample=48000,volume=1.35,adelay={int(S(BEACH)*1000)}:all=1[s{i}]')
    c=S(CH); add('music_boss_vertex',c,1.0,ss=6.857+.03+40*BAR-72/24,dur=3.0,fi=.6); rise(c+.9,2.1,.7)
    for j in range(9): sfx('land',c+j*.19,.32+.03*j,1.3+.05*(j%2))
    sfx('jump',when('charge',40),.9,.7); sfx('chargeShot',when('charge',30),.8,.7); sfx('explode',S(LOGO)-.10,1.0,.6); sfx('zap',S(LOGO)-.14,.6,.7)
    add('music_boss_vertex',S(LOGO),1.25,ss=6.857+.03+40*BAR,dur=S(END+44-LOGO),fo=2.4)
    for f,g in((12,1.2),(22,1.3)): boom(when('logo',f),g); sfx('punchBlock',when('logo',f),.8,.6); sfx('land',when('logo',f),.8,.6)
    sfx('ready',when('logo',44),.4,.8)
    g=';'.join(F)+';'+''.join(f'[s{i}]' for i in range(len(F)))+f'amix=inputs={len(F)}:normalize=0:duration=longest,atrim=0:{L},highpass=f=24,acompressor=threshold=-11dB:ratio=2:attack=15:release=180:makeup=1.15,volume=.82,alimiter=limit=0.80:level=false,afade=t=out:st={L-1.2}:d=1.2[o]'
    subprocess.run(['ffmpeg','-v','error','-y',*I,'-filter_complex',g,'-map','[o]','-ar','48000','-c:a','pcm_s24le',W+'/trailer.wav'],check=True)
if sys.argv[1]=='picture':
    H=int(sys.argv[2]) if len(sys.argv)>2 else 1608; w=round(H*3840/1608/2)*2; os.makedirs(W+'/parts',exist_ok=True); L=[]
    for i,x in enumerate(T):
        o=f'{W}/parts/{i:02d}_{H}.mkv'; L.append(o); n=x['n']; h=x.get('hold',0)
        if x['x'].startswith('card'): src=['-loop','1','-framerate','24','-i',f"{W}/cards/{x['x'][5:]}.png"]; vf=f"zoompan=z='1+.03*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=3840x1608:fps=24,fade=t=in:d=0.5,fade=t=out:st={n/24-.35}:d=0.35"
        else:
            d=W+('/frames' if x['x']=='beach' else '/out/'+x['x']); src=['-framerate','24','-start_number',str(x['a']),'-i',d+'/%04d.png']; vf='null'
            if x['x']=='street': vf='fade=t=in:d=0.8,fade=t=out:st=3.5:d=0.5'
            if x['x']=='visor': vf='fade=t=in:d=0.4'
            if x['x']=='home': vf='fade=t=in:d=0.25,fade=t=out:st=3.43:d=0.4'
            if x['x']=='beach': vf='fade=t=in:d=0.5'
            if x['x']=='charge': vf='fade=t=out:st=2.79:d=0.17:color=0xcfeaff'
            if x['x']=='logo': vf=f'fade=t=in:d=0.35:color=0xcfeaff,tpad=stop_mode=clone:stop_duration=3,fade=t=out:st={(n+h)/24-1.3}:d=1.2'
        subprocess.run(['ffmpeg','-v','error','-y',*src,'-frames:v',str(n+h),'-vf',vf+f',scale={w}:{H}:flags=lanczos,format=yuv422p10le','-c:v','ffv1','-r','24',o],check=True)
    open(W+'/parts/list.txt','w').write(''.join(f"file '{o}'\n" for o in L))
