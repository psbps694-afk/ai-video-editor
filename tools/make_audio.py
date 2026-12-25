"""Makes every built-in music track and sound effect from pure maths.
No samples are used, so there is nothing to license. Output is dedicated to the public domain (CC0-1.0).
Run: python3 tools/make_audio.py   (needs numpy, scipy, ffmpeg)"""
import numpy as np, subprocess, wave, json, os
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; rng=np.random.default_rng(7)
OUT=os.path.join(os.path.dirname(__file__),'..','public','audio')
def hz(m): return 440*2**((m-69)/12)
def T(d): return np.arange(int(d*SR))/SR
def filt(x,f,kind='low',o=2): return sosfilt(butter(o,np.clip(np.array(f)/(SR/2),1e-4,.99),kind,output='sos'),x,axis=0)
def adsr(n,a,r):
    e=np.ones(n);A=min(n,int(a*SR));R=min(n,int(r*SR));e[:A]*=np.linspace(0,1,A);e[n-R:]*=np.linspace(1,0,R)**1.5;return e
def pad(m,d,bright=1100):
    t=T(d);x=sum(np.sin(2*np.pi*hz(m)*k*(1+dt)*t+p)/k**1.4 for k in range(1,9) for dt,p in((-.0025,0),(.0025,1),(0,2)))
    return filt(x,bright)*adsr(len(t),min(1.2,d*.3),min(1.4,d*.35))*.09
def piano(m,d,v=1):
    t=T(d);f=hz(m);x=sum(np.sin(2*np.pi*f*k*np.sqrt(1+.0004*k*k)*t)*np.exp(-t*(1.1+k*.75))/k**1.25 for k in range(1,9))
    x[:200]*=np.linspace(0,1,200);return x*.3*v*adsr(len(t),.002,.08)
def pluck(m,d,v=1,b=2600):
    t=T(d);f=hz(m);x=sum(np.sin(2*np.pi*f*k*t)*np.exp(-t*(5+k*2.4))/k for k in range(1,12));return filt(x,b)*.32*v*adsr(len(t),.002,.03)
def string(m,d,v=1):  # Karplus-Strong plucked string
    n=int(d*SR);p=int(SR/hz(m));b=rng.uniform(-1,1,p);b=np.convolve(b,np.ones(4)/4,'same');o=np.zeros(n)
    for i in range(0,n,p):
        k=min(p,n-i);o[i:i+k]=b[:k];b=.996*.5*(b+np.roll(b,1))
    return o*.5*v*adsr(n,.001,.05)
def bass(m,d,v=1):
    t=T(d);f=hz(m);x=np.sin(2*np.pi*f*t)+.45*np.sin(4*np.pi*f*t)+.2*np.sin(6*np.pi*f*t);return np.tanh(x*1.3)*.34*v*adsr(len(t),.006,.06)
def kick(v=1,f0=48):
    t=T(.34);return np.sin(2*np.pi*(f0*t+7*(1-np.exp(-t*34))))*np.exp(-t*11)*.95*v
def snare(v=1):
    t=T(.22);return (filt(rng.standard_normal(len(t)),[900,8000],'band')*np.exp(-t*19)*.5+np.sin(2*np.pi*190*t)*np.exp(-t*26)*.4)*v
def clap(v=1):
    t=T(.25);n=filt(rng.standard_normal(len(t)),[1000,5200],'band');e=np.exp(-t*22)
    for q in(.012,.024): e+=np.where(t>q,np.exp(-(t-q)*60),0)*.7
    return n*e*.34*v
def hat(v=1,d=.05):
    t=T(d*3);return filt(rng.standard_normal(len(t)),7500,'high')*np.exp(-t/d*1.6)*.2*v
def tabla(m,v=1,bend=0):
    t=T(.4);f=hz(m)*(1+bend*np.exp(-t*18));ph=2*np.pi*np.cumsum(f)/SR
    return (np.sin(ph)+.5*np.sin(2.02*ph)*np.exp(-t*8))*np.exp(-t*9)*.5*v+filt(rng.standard_normal(len(t)),3000,'high')*np.exp(-t*90)*.15*v
class Mix:
    def __init__(s,d): s.b=np.zeros((int((d+4)*SR),2));s.w=np.zeros_like(s.b);s.d=d
    def add(s,x,at,pan=0,wet=.2,g=1):
        i=int(at*SR);k=min(len(x),len(s.b)-i)
        if k<=0:return
        st=np.stack([x[:k]*np.cos((pan+1)*np.pi/4),x[:k]*np.sin((pan+1)*np.pi/4)],1)*1.41*g
        s.b[i:i+k]+=st;s.w[i:i+k]+=st*wet
    def out(s,name,rv=2.0,peak=.89):
        t=T(rv);ir=np.stack([filt(rng.standard_normal(len(t)),5200)*np.exp(-t*(6/rv)) for _ in range(2)],1);ir/=np.sqrt((ir**2).sum(0))
        w=np.stack([fftconvolve(s.w[:,c],ir[:,c])[:len(s.b)] for c in range(2)],1)
        x=(s.b+w*.9)[:int(s.d*SR)];x=filt(x,28,'high');x=np.tanh(x/np.percentile(np.abs(x),99.7)*.8);x*=peak/np.abs(x).max()
        x[:400]*=np.linspace(0,1,400)[:,None];x[-2000:]*=np.linspace(1,0,2000)[:,None];save(name,x)
def save(name,x):
    p=f'/tmp/{name}.wav';w=wave.open(p,'wb');w.setnchannels(2 if x.ndim==2 else 1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-c:a','libmp3lame','-b:a','128k' if x.ndim==2 else '96k',f'{OUT}/{name}.mp3'],check=True);print(name,round(len(x)/SR,2))
man={'music':[],'sfx':[]}
def reg(i,en,hi,bpm,bars): man['music'].append(dict(id=i,en=en,hi=hi,bpm=bpm,dur=round(bars*240/bpm,4)))
def cinematic():
    bpm=80;b=60/bpm;bars=20;m=Mix(bars*4*b);ch=[(45,[57,60,64,71]),(41,[57,60,65,72]),(48,[55,60,64,67]),(43,[55,59,62,69])]
    for i in range(bars):
        r,c=ch[i%4];t=i*4*b;lift=min(1,.45+i/12)
        for n in c:m.add(pad(n,4.6*b,700+i*60),t,rng.uniform(-.6,.6),.5,lift)
        m.add(pad(r-12,4.4*b,300),t,0,.2,1.8)
        if i>=2:
            for k,n in enumerate([c[0],c[2],c[1]+12,c[2],c[3],c[2],c[1]+12,c[2]]):m.add(piano(n+12,1.6,.5*lift),t+k*b/2,-.3+.09*k,.5)
        if i>=4 and i%2==0:m.add(kick(1.1,38),t,0,.6);m.add(kick(.6,38),t+2.5*b,0,.6)
        if i>=8:
            for k in range(8):m.add(tabla(38,.5 if k%4 else .8),t+k*b/2,.15*(-1)**k,.5)
        if i>=12:m.add(filt(snare(.5),3000),t+2*b,0,.7)
    m.out('cinematic',3.2);reg('cinematic','Golden Hour','सुनहरा पल',bpm,bars)
def teaching():
    bpm=92;b=60/bpm;bars=24;m=Mix(bars*4*b);ch=[(48,[64,67,71,74]),(45,[60,64,67,71]),(41,[60,64,65,69]),(43,[59,62,65,69])]
    for i in range(bars):
        r,c=ch[i%4];t=i*4*b
        for n in c:m.add(pad(n-12,4.3*b,620),t,0,.4,.55)
        for k,(o,n) in enumerate([(0,0),(1.5,2),(2,1),(3,3),(3.5,2)]):m.add(pluck(c[n],1.1,.65,1700),t+o*b,.35*(-1)**k,.35)
        m.add(bass(r-12,1.3*b,.6),t);m.add(bass(r-12,.8*b,.45),t+2.5*b)
        if i>=2:
            m.add(filt(kick(.55),900),t);m.add(filt(kick(.45),900),t+2.5*b)
            for q in(1,3):m.add(filt(snare(.28),4200),t+q*b,.1,.3)
            for k in range(8):m.add(hat(.28 if k%2 else .16,.025),t+k*b/2+(.02 if k%2 else 0),.3)
    m.out('teaching',1.4);reg('teaching','Study Desk','पढ़ाई की मेज़',bpm,bars)
def viral():
    bpm=126;b=60/bpm;bars=32;m=Mix(bars*4*b);roots=[45,45,41,43];mel=[69,72,76,72,74,72,69,67]
    for i in range(bars):
        r=roots[i%4];t=i*4*b;br=i%16 in(14,15)
        for q in range(4):
            if not br:m.add(kick(1.1),t+q*b,0,.03)
            m.add(hat(.8,.04),t+(q+.5)*b,.2)
            m.add(bass(r-12,b*.42,1.1),t+(q+.5)*b);m.add(bass(r,b*.2,.6),t+(q+.75)*b)
            if q in(1,3):m.add(clap(1),t+q*b,0,.25)
        for k in range(16):
            m.add(hat(.25,.018),t+k*b/4,-.3)
            if i>=4 and k in(0,3,6,8,11,14):m.add(pluck(mel[(k//2+i)%8]+(12 if i%8>5 else 0),.4,.6,3800),t+k*b/4,.4*(-1)**k,.3)
        for n in(0,3 if r==45 else 4,7):m.add(pad(r+12+n,4*b,1900),t,rng.uniform(-.5,.5),.3,.5)
        if br:
            for k in range(8):m.add(snare(.2+.08*k),t+(2+k/4)*b,0,.2)
    m.out('viral',1.0);reg('viral','Scroll Stopper','धमाल बीट',bpm,bars)
def business():
    bpm=112;b=60/bpm;bars=28;m=Mix(bars*4*b);ch=[(48,[60,64,67]),(43,[59,62,67]),(45,[60,64,69]),(41,[60,65,69])]
    for i in range(bars):
        r,c=ch[i%4];t=i*4*b
        for k in range(8):
            m.add(pluck(c[[0,2,1,2,0,2,1,2][k]]+12,.7,.5 if k%2 else .75,3200),t+k*b/2,.45*(-1)**k,.3)
            m.add(bass(r-12,b*.44,.75),t+k*b/2)
        for n in c:m.add(pad(n,4.2*b,1300),t,0,.35,.6);m.add(piano(n,2,.35),t,.1,.3)
        if i>=2:
            for q in(0,2):m.add(kick(.9),t+q*b)
            for q in(1,3):m.add(clap(.75),t+q*b,0,.3)
            m.add(kick(.6),t+2.5*b)
            for k in range(8):m.add(hat(.4 if k%2 else .2,.03),t+k*b/2,.25)
    m.out('business',1.3);reg('business','Open for Business','तरक़्क़ी',bpm,bars)
def documentary():
    bpm=70;b=60/bpm;bars=16;m=Mix(bars*4*b);ch=[(38,[62,65,69]),(34,[62,65,70]),(36,[60,64,67]),(33,[61,64,69])]
    for i in range(bars):
        r,c=ch[i%4];t=i*4*b
        m.add(pad(r,4.8*b,260),t,0,.3,2.2)
        for n in c:m.add(pad(n-12,4.8*b,480),t,rng.uniform(-.7,.7),.6,.7)
        for o,n in((0,0),(1.5,1),(3,2)) if i%2==0 else((0,2),(2,1)):m.add(piano(c[n]+(12 if i%4==3 else 0),3.2,.62),t+o*b,.2,.7)
        if i>=6:m.add(filt(kick(.6,36),400),t,0,.7)
    m.out('documentary',3.6);reg('documentary','Quiet Witness','ख़ामोश गवाह',bpm,bars)
def desi():
    bpm=100;b=60/bpm;bars=24;m=Mix(bars*4*b);sc=[62,64,66,67,69,71,72,74,76]
    ph=[[7,6,5,4,-1,5,4,-1],[4,5,4,2,-1,1,0,-1],[0,2,4,5,-1,4,2,-1],[4,3,2,1,0,-1,0,-1]]
    for i in range(bars):
        t=i*4*b
        for n,g in((38,1.2),(45,.8),(50,.5)):m.add(pad(n,4.6*b,600),t,0,.3,g)
        for k,s in enumerate(ph[i%4]):
            if s>=0:m.add(string(sc[s],1.6,.75),t+k*b/2,-.2,.4)
        if i>=2:
            for q,n,v,bd in((0,43,1,.5),(1,62,.6,0),(1.5,62,.5,0),(2,43,.9,-.2),(3,62,.7,0),(3.25,60,.4,0),(3.5,43,.6,.6)):m.add(tabla(n,v,bd),t+q*b,.15,.25)
        if i>=8:
            for k in range(8):m.add(hat(.35 if k%2 else .15,.05),t+k*b/2,.4)
    m.out('desi',1.6);reg('desi','Desi Morning','देसी सुबह',bpm,bars)
def sfx():
    def r(i,en,hi,x,p=.8):
        x=x/np.abs(x).max()*p;x[-200:]*=np.linspace(1,0,200);save('fx_'+i,x);man['sfx'].append(dict(id=i,en=en,hi=hi,dur=round(len(x)/SR,3)))
    def sweep(d,f0,f1,pk):
        t=T(d);n=rng.standard_normal(len(t));o=np.zeros(len(t));u=t/d
        for i in range(0,len(t),512):
            f=f0*(f1/f0)**u[i];o[i:i+512]=0
        bands=np.geomspace(min(f0,f1),max(f0,f1),14);c=f0*(f1/f0)**u
        for q in bands:o+=filt(n,[q*.8,min(q*1.25,20000)],'band')*np.exp(-(np.log2(c/q))**2*2.2)
        return o*np.where(u<pk,(u/pk)**2,((1-u)/(1-pk))**1.6)
    r('whoosh','Whoosh','सूँ',sweep(.6,350,4200,.6));r('swish','Swish','स्विश',sweep(.28,1200,7000,.45),.6);r('riser','Riser','चढ़ाव',sweep(1.6,200,7000,.96))
    t=T(.12);r('pop','Pop','पॉप',np.sin(2*np.pi*(420*t+900*t*t*4))*np.exp(-t*34))
    t=T(.05);r('click','Click','क्लिक',np.sin(2*np.pi*2100*t)*np.exp(-t*130)+.3*rng.standard_normal(len(t))*np.exp(-t*300),.6)
    t=T(1.3);r('ding','Ding','डिंग',sum(np.sin(2*np.pi*1318*k*t)*np.exp(-t*(3+k*2))/k for k in(1,2,2.76,4.1)),.6)
    t=T(1.6);r('boom','Boom','धूम',np.tanh(2*np.sin(2*np.pi*(38*t+6*(1-np.exp(-t*22))))*np.exp(-t*3))+.2*filt(rng.standard_normal(len(t)),300)*np.exp(-t*4))
    x=np.zeros(int(1.2*SR))
    for k,n in enumerate((72,76,79,84)):
        y=pluck(n,.8,1,5000);i=int(k*.09*SR);x[i:i+len(y)]+=y[:len(x)-i]
    r('success','Success','शाबाश',x,.7)
    x=np.zeros(int(.5*SR));
    for k in range(2):
        y=kick(1,60);i=int(k*.16*SR);x[i:i+len(y)]+=y[:len(x)-i]*(1-.2*k)
    r('thump','Thump','धक',x)
    x=filt(rng.standard_normal(int(.18*SR)),2500,'high');tt=T(.18);r('shutter','Camera','कैमरा',x*(np.exp(-tt*90)+np.where(tt>.08,np.exp(-(tt-.08)*70),0)),.6)
os.makedirs(OUT,exist_ok=True)
for f in(cinematic,teaching,viral,business,documentary,desi,sfx):f()
json.dump(man,open(os.path.join(os.path.dirname(__file__),'..','src','audio-manifest.json'),'w'),ensure_ascii=False,indent=1)
