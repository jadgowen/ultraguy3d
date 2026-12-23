# loudness second by second, and the beat, of a piece
import subprocess,sys,array,math
for n in sys.argv[1:]:
    raw=subprocess.run(['ffmpeg','-v','error','-i',__import__('os').path.dirname(__import__('os').path.abspath(__file__))+f'/../../public/audio/music_{n}.mp3','-ac','1','-ar','8000','-f','s16le','-'],capture_output=True).stdout; a=array.array('h',raw); H=80
    e=[math.sqrt(sum(x*x for x in a[i:i+H])/H) for i in range(0,len(a)-H,H)]  # 100/s
    o=[max(0,math.log(e[i]+50)-math.log(e[i-2]+50)) for i in range(2,len(e))]; m=sum(o)/len(o); o=[x-m for x in o]
    best=[]
    for bpm in range(70,181):
        L=6000/bpm; s=0
        for k in(1,2,4): 
            d=round(L*k); s+=sum(o[i]*o[i+d] for i in range(0,min(len(o)-d,5000)))/k**.5
        best.append((s,bpm))
    best.sort(reverse=True); L=6000/best[0][1]; ph=max(range(int(L)),key=lambda q:sum(o[round(q+j*L)] for j in range(int((len(o)-q)/L)-1)))
    print(n,'bpm',[b for _,b in best[:4]],'first beat',(ph+2)/100,'| dB each 2 s:',' '.join(str(round(20*math.log10(max(1,math.sqrt(sum(x*x for x in e[i:i+200])/200))/32768))) for i in range(0,len(e)-200,200)))
