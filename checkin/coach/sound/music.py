"""Makes ranking.aac, the sound track of the leaderboard video. The beat is written here (numpy); drum rolls, cheers, crash and hits are CC0 sounds.
Every part is a whole number of AAC frames and starts and ends in silence, so the app can leave parts out (small groups) without clicks.
Run: python3 music.py FREESOUND_FOLDER ../../../.claude/skills/sound-effects/sfx ranking.aac   (numpy, scipy, ffmpeg; also writes OUT.song.mp3 to listen to; prints the positions for CUT in ../video.js)"""
import numpy as np, subprocess, sys, json, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; F=1024; H=47*F            # H = half a bar, about 1 second (119.7 BPM)
B=H//2; rng=np.random.default_rng(7)
SFX=sys.argv[1]; LIB=sys.argv[2]; OUT=sys.argv[3]
PARTS=[('intro',4),('t10',6),('tease',2),('p3',3),('p2',3),('roll',2),('p1',6),('end',5)]
def load(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8')
def filt(x,f,k='low',o=2): return sosfilt(butter(o,np.array(f)/(SR/2),k,output='sos'),x,axis=0)
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def st(x,pan=0): return np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
hz=lambda m:440*2**((m-69)/12)
def kick():
    n=int(.32*SR); t=np.arange(n)/SR; f=48+130*np.exp(-t/.028); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.13); x[:200]+=rng.normal(0,.25,200)*np.linspace(1,0,200); return st(np.tanh(1.6*x))*.8
def clap():
    n=int(.25*SR); x=np.zeros(n)
    for d in(0,.011,.023): k=int(d*SR); x[k:]+=rng.normal(0,1,n-k)*np.exp(-np.arange(n-k)/SR/(.012 if d<.02 else .075))
    x=filt(x,[900,7000],'band'); return np.stack([x,np.roll(x,31)],1)*.42
def hat(o=False):
    n=int((.16 if o else .05)*SR); x=filt(rng.normal(0,1,n),7500,'high')*np.exp(-np.arange(n)/SR/(.05 if o else .014)); return st(x,.25)*.17
def saw(f,n,ph): return 2*((np.arange(n)*f/SR+ph)%1)-1
def chord(ms,n,cut=2600,dec=None):
    o=np.zeros((n,2))
    for m in ms:
        for j,dt in enumerate((-.09,-.04,0,.05,.1)): o+=st(saw(hz(m+dt),n,rng.random()),(j-2)/2.4)
    o=filt(o,cut); e=np.minimum(1,np.arange(n)/SR/.006)
    e*=np.exp(-np.arange(n)/SR/dec) if dec else np.minimum(1,(n-np.arange(n))/SR/.03)
    return filt(o,140,'high')*e[:,None]*.035
def bass(m,n):
    t=np.arange(n)/SR; x=np.sin(2*np.pi*hz(m)*t)+.35*filt(saw(hz(m),n,0),500); return st(np.tanh(1.3*x)*np.minimum(1,t/.004)*np.minimum(1,(n-np.arange(n))/SR/.02))*.3
def pluck(m,d=.16,g=.16,pan=0):
    n=int(.7*SR); t=np.arange(n)/SR; x=sum(np.sin(2*np.pi*hz(m)*k*t)*np.exp(-t/(d/k))/k for k in(1,2,3,5)); return st(x*np.minimum(1,t/.002),pan)*g
def brass(ms,n,g=.055):
    o=np.zeros((n,2)); t=np.arange(n)/SR; swell=np.minimum(1,t/.03)
    for m in ms:
        vib=np.cumsum(hz(m)*(1+.004*np.sin(2*np.pi*5.2*t)*np.minimum(1,t/.4)))/SR
        for d,p in((0,-.4),(.0031,.4)): x=2*((vib*(1+d)+rng.random())%1)-1; o+=st(x,p)
    return filt(o,3400)*(swell*np.minimum(1,(n-np.arange(n))/SR/.05))[:,None]*g
K,C=kick(),clap()
hit=load(LIB+'/impact/fs-177242-cinematic-impact.ogg'); boom=load(LIB+'/impact/fs-222517-dramatic-hit.ogg'); punch=load(LIB+'/impact/kenney-impact-impactpunch-heavy-000.ogg')
whoosh=load(LIB+'/kit/whoosh.ogg'); shim=load(LIB+'/ding/fs-349504-triangle-open-04.ogg')
crash=load(SFX+'/crash-696226.mp3'); roll=load(SFX+'/roll-569113.mp3'); cheer=load(SFX+'/cheer-830415.mp3'); clap2=load(SFX+'/cheer-196092.mp3')
nm=lambda x:x/np.abs(x).max()
hit,boom,punch,whoosh,shim,crash,cheer,clap2=map(nm,(hit,boom,punch,whoosh,shim,crash,cheer,clap2))
def peak(x): return int(np.argmax(np.abs(x).max(1)>.5))
# the drum roll sound: its crash starts where it is loudest; keep the build-up before it
e=np.sqrt(np.convolve((roll**2).mean(1),np.ones(480)/480,'same')); rc=int(np.argmax(filt((roll**2).mean(1),200)[:7*SR])); 
hf=np.abs(filt(roll.mean(1),6000,'high')); hs=np.convolve(hf,np.ones(960)/960,'same'); rc=int(np.argmax(np.diff(hs[SR*4:SR*8:480]))*480+SR*4)
roll=nm(roll[max(0,rc-6*SR):rc-600]); print('roll build-up',round(len(roll)/SR,2),'s before crash at',round(rc/SR,2))
Dm,Bb,Cc,Am,Ff,Gm=[62,65,69],[58,62,65],[60,64,67],[57,61,64],[60,65,69],[58,62,67]
roots={id(Dm):38,id(Bb):34,id(Cc):36,id(Am):33,id(Ff):41,id(Gm):31}
def part(name,n):
    N=n*H; m=np.zeros((N+4*SR,2)); s=np.zeros_like(m); d=np.zeros_like(m); o0=F+120   # first frame is silent
    def add(bus,x,at,g=1.):
        a=int(at)+o0
        if a<0: x=x[-a:]; a=0
        x=x[:len(bus)-a]; bus[a:a+len(x)]+=x*g
    def groove(a,b,kicks=True,claps=True,hats=True):
        for k in range(int(a*2),int(b*2)):
            if kicks: add(d,K,k*B)
            if claps and k%2: add(d,C,k*B)
            if hats: add(d,hat(),k*B); add(d,hat(True),(k+.5)*B); add(d,hat(),(k+.25)*B,.55); add(d,hat(),(k+.75)*B,.55)
    def harm(seq,cut=2600,long=False):   # (chord, start, length) in H
        for c,a,l in seq:
            for k in range(int(l*4)): add(m,bass(roots[id(c)]+(12 if k%4==3 else 0),int(B*.46)),(a*2+k*.5)*B)
            if long: add(m,chord(c+[c[0]+12],int(l*H),cut),a*H)
            else:
                for q in(0,.75,1.5,2.5,3,3.75):
                    if q<l*2: add(m,chord(c+[c[0]+12],int(.34*SR),cut,.13),(a*2+q)*B,1.25)
    def rolls(a,l,g=.8): x=roll[-int(l*H):]*np.linspace(.35,1,int(l*H))[:,None]; add(s,x,a*H,g)
    def rise(a,l,g=.2):
        k=int(l*H); t=np.arange(k)/k; x=rng.normal(0,1,(k,2)); lo,hi=filt(x,1200),filt(x,3500,'high'); add(s,(lo*(1-t)[:,None]+hi*t[:,None]*1.4)*(t**2)[:,None],a*H,g)
    if name=='intro':
        add(s,hit,0,.8); add(s,crash,0,.35); groove(0,2,claps=False,hats=False); groove(2,4); harm([(Dm,0,2),(Bb,2,2)],1700); rise(3,1); add(s,whoosh,4*H-int(.35*SR),.35)
    if name=='t10':
        add(s,punch,0,.8); add(s,crash,0,.3); groove(0,6); harm([(Dm,0,2),(Bb,2,2),(Cc,4,2)],3000)
        for k in range(8): add(m,pluck([74,77,81,86,82,86,89,93][k],.22,.24,(-1)**k*.4),(k+1)*B); add(s,punch,(k+1)*B,.34)
        rise(5,1); add(s,whoosh,6*H-int(.35*SR),.35)
    if name=='tease':
        for k,q in((0,.5),(1,.6),(2,.7),(3,.9)): add(s,punch,k*B,q); add(s,hit,k*B,q*.55)   # TOP, 3, 2, 1
        add(s,boom,0,.75); rolls(0,2); add(m,chord(Am+[69],2*H-F*2,1300),0,.8); add(m,bass(33,2*H-F*2),0,.7); rise(0,2,.22)
    if name in('p3','p2'):   # one beat of air while the number hangs over the stage, then everything lands on beat 1
        c,c2=(Dm,Bb) if name=='p3' else (Ff,Cc)
        add(s,whoosh,B-int(.35*SR),.6); add(s,boom,0,.35); add(m,bass(33,B-F*2),0,.5)
        add(s,hit,B,.95); add(s,crash,B,.5); add(s,punch,B,.7); add(s,punch,1.5*B,.45); groove(.5,3); harm([(c,.5,1.5),(c2,2,1)],3200); add(m,brass([x+12 for x in c],int(1.2*H)),B,.8); add(s,clap2[int(.7*SR):],B,.34 if name=='p3' else .42)
        for k,x in enumerate((74,77,81) if name=='p3' else (77,81,84)): add(m,pluck(x+12,.3,.13,k*.4-.4),B+k*B/4)
        if name=='p3': add(s,whoosh,3*H-int(.35*SR),.4)
    if name=='roll':
        add(s,boom,0,.8); rolls(0,2,.95); rise(0,2,.3); add(m,bass(33,2*H-F*2),0,.7)
        for k in range(16): add(d,C,k*B/4,.12+.045*k)
    if name=='p1':   # the same, louder, with the crown landing on beat 2
        add(s,whoosh,B-int(.35*SR),.7); add(m,bass(29,B-F*2),0,.6)
        add(s,hit,B,1); add(s,boom,B,.6); add(s,crash,B,.75); add(s,punch,2*B,.6); add(s,crash,4*H,.35); add(s,shim,2*B,.35); add(s,cheer,B,.72); groove(.5,6); harm([(Ff,.5,.5),(Cc,1,1),(Dm,2,1),(Bb,3,1),(Ff,4,1),(Cc,5,1)],4200)
        for a,l,c in((.5,.95,Ff),(1.5,.45,Cc),(2,1.4,Dm),(3.5,.45,Bb),(4,1,Ff),(5,.95,Cc)): add(m,brass([x+12 for x in c]+[c[0]],int(l*H)),a*H,1.05)
        for k in range(2,24): add(m,pluck([77,81,84,89][k%4]+(12 if k%8>3 else 0),.14,.09,(-1)**k*.6),k*B/2)
    if name=='end':
        for k in(1,2,3): add(s,punch,k*B,.5+.12*k)   # the three steps of the podium
        groove(0,3); harm([(Bb,0,1),(Cc,1,1)],3600); add(m,brass([70,74,77],H),0,.9); add(m,brass([72,76,79],H),H,.9); add(s,cheer[int(5*SR):],0,.5); add(s,crash,2*H,.8); add(s,hit,2*H,.7)
        add(m,brass([77,81,84,65],int(2.6*H)),2*H,1.1); add(m,chord(Ff+[72,77],int(2.6*H),4200,1.4),2*H,1.5); add(m,bass(29,int(1.8*H)),2*H,.9); add(s,shim,2*H,.35)
        d[int(2*H)+o0+int(.4*SR):]=0
    # the beat pushes the music down a little on every kick
    if name not in('tease','roll'):
        g=np.ones(len(m)); 
        last=4 if name=='end' else n*2
        for k in range(1 if name in('p3','p2','p1') else 0,last): a=k*B+o0; t=np.arange(B)/SR; g[a:a+B]=np.minimum(g[a:a+B],1-.55*np.exp(-t/.11))
        m*=g[:,None]
    x=(m*1.0+d*.85+s*.8)[:N]
    if name=='end': x*=np.clip((N-np.arange(N))/SR/1.6,0,1)[:,None]**1.3
    f=int(.006*SR); x[-f:]*=np.linspace(1,0,f)[:,None]; x[:F]=0
    return x
ps=[(k,n,part(k,n)) for k,n in PARTS]
pk=lambda x:np.sqrt((x**2).mean())
# one gentle limiter over everything
def lim(x,g):
    x=x*g; a=np.abs(x).max(1); w=480; pad=np.pad(a,(w,w)); 
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    r=np.minimum(1,.84/np.maximum(1e-6,maximum_filter1d(a,2*w+1))); return x*uniform_filter1d(r,w)[:,None]
GAIN=dict(intro=.72,t10=.64,tease=.66,p3=.72,p2=.76,roll=.72,p1=.92,end=.82)
sil=np.zeros((4*F,2)); buf=[sil]; pos=4; meta={}
for k,n,x in ps: x=lim(x,GAIN[k]); x[:F]=0; meta[k]=[pos,n*47]; buf+=[x,sil]; pos+=n*47+4; print(k,'%.2fs rms %.1f dB peak %.2f'%(n*H/SR,20*np.log10(pk(x)),np.abs(x).max()))
full=np.concatenate(buf); full.astype('<f4').tofile(OUT+'.full.f32'); np.concatenate([x for *_,x in map(lambda q:q,[(k,lim(x,GAIN[k])) for k,n,x in ps])]).astype('<f4').tofile(OUT+'.song.f32')
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i',OUT+'.full.f32','-c:a','aac','-b:a','128k','-f','adts',OUT],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i',OUT+'.song.f32','-c:a','libmp3lame','-b:a','192k',OUT+'.song.mp3'],check=True)
print(json.dumps(meta)); print(os.path.getsize(OUT))
for x in ('.full.f32','.song.f32'): os.remove(OUT+x)
