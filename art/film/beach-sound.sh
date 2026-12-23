# sound for the test shot: $1 = where the music starts in its file, so its swell lands as the eye opens (4.7 s)
cd "$(dirname "$0")"; A=../../public/audio
ffmpeg -loglevel error -y -ss $1 -t 8.6 -i $A/music_cullrise.mp3 -i $A/sfx_whoosh.mp3 -i $A/sfx_land.mp3 -i $A/sfx_explode.mp3 -i $A/sfx_crumble.mp3 -i $A/sfx_splash.mp3 -i $A/sfx_glitch.mp3 -i $A/sfx_door.mp3 -i $A/sfx_chargeShot.mp3 \
 -f lavfi -t 8 -i "anoisesrc=c=brown:a=0.5:r=48000:seed=3" -f lavfi -t 1.6 -i "aevalsrc='0.95*sin(2*PI*(38*t+22*(1-exp(-7*t))/7*3))*exp(-2.6*t)':s=48000" -f lavfi -t 5.6 -i "aevalsrc='0.5*(sin(2*PI*31*t)+0.6*sin(2*PI*46.5*t+sin(2*PI*0.7*t)))*min(1,t/2.4)':s=48000" -f lavfi -t 2.2 -i "aevalsrc='0.9*sin(2*PI*(30*t+40*(1-exp(-5*t))/5*2))*exp(-1.7*t)':s=48000" \
 -filter_complex "
 [0]aresample=48000,afade=t=in:d=0.6,volume='if(lt(t,3.6),0.75,1.0)':eval=frame,adelay=0|0[mu];
 [1]aresample=48000,asetrate=36000,aresample=48000,volume=1.1,adelay=520|520[wh];
 [2]aresample=48000,asetrate=32000,aresample=48000,volume=1.6,adelay=950|950[la];
 [3]aresample=48000,asetrate=26000,aresample=48000,volume=1.0,adelay=960|960[ex];
 [4]aresample=48000,asetrate=33000,aresample=48000,volume=.8,adelay=1080|1080[cr];
 [5]aresample=48000,asetrate=17000,aresample=48000,volume=.8,aecho=.8:.6:180|390:.4|.25,adelay=2650|2650[sp];
 [6]aresample=48000,volume=.35,adelay=3900|3900[gl];
 [7]aresample=48000,asetrate=24000,aresample=48000,volume=1.0,aecho=.8:.6:120|260:.4|.2,adelay=4450|4450[dr];
 [8]aresample=48000,asetrate=30000,aresample=48000,volume=.45,adelay=6500|6500[ch];
 [9]lowpass=f=900,highpass=f=80,tremolo=f=0.22:d=0.6,volume=.30[sea];
 [10]adelay=960|960[bo];[11]volume=.42,adelay=2400|2400[ru];[12]adelay=4640|4640[b2];
 [mu][wh][la][ex][cr][sp][gl][dr][ch][sea][bo][ru][b2]amix=inputs=13:normalize=0:duration=longest,atrim=0:8,afade=t=out:st=7.5:d=0.5,loudnorm=I=-16:TP=-1.5:LRA=14,aresample=48000[o]" -map "[o]" -ac 2 mix.wav
