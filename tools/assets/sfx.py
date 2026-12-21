import sys,subprocess,os,glob
import numpy as np
from scipy import signal as sg
from concurrent.futures import ThreadPoolExecutor
S,OUT=sys.argv[1:3]; SR=44100; rng=np.random.default_rng(3)
def rd(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'{S}/{p}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
    a=np.frombuffer(r.stdout,'<f4').astype('float64')
    if len(a)==0: raise Exception(p+r.stderr.decode())
    return a
def trim(a,th=.012,tail=None):
    i=np.where(np.abs(a)>th*np.abs(a).max())[0]; a=a[max(0,i[0]-60):i[-1]+1]
    if tail: a=a[:int(tail*SR)]
    n=min(len(a)//4,int(.03*SR)); a=a.copy(); a[-n:]*=np.linspace(1,0,n)**2; return a
def norm(a,pk=.89): return a/np.abs(a).max()*pk
def pit(a,f): n=int(len(a)/f); return np.interp(np.arange(n)*f,np.arange(len(a)),a)
def mixs(*xs):
    n=max(len(x)+int(d*SR) for x,g,d in xs); o=np.zeros(n)
    for x,g,d in xs: k=int(d*SR); o[k:k+len(x)]+=norm(x,1)*g
    return o
def noise(t): return rng.standard_normal(int(t*SR))
def bp(a,lo,hi,o=2): return sg.sosfilt(sg.butter(o,[lo,hi],'band',fs=SR,output='sos'),a)
def lp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'low',fs=SR,output='sos'),a)
def hp(a,f,o=2): return sg.sosfilt(sg.butter(o,f,'high',fs=SR,output='sos'),a)
def env(t,at,dec): x=np.arange(int(t*SR))/SR; return np.minimum(1,x/max(at,1e-4))*np.exp(-np.maximum(0,x-at)/dec)
def modal(fr,am,dc,t): x=np.arange(int(t*SR))/SR; return sum(a*np.sin(2*np.pi*f*x+rng.uniform(0,6))*np.exp(-x/d) for f,a,d in zip(fr,am,dc))
def loop(a,x=.6): # crossfade the end into the start
    n=int(x*SR); b=a[:-n].copy(); w=np.sqrt(np.linspace(0,1,n)); b[:n]=b[:n]*w+a[-n:]*w[::-1]; return b
R={}
def put(n,a,pk=.89): R[n]=norm(a,pk)
# --- anvil: steel-on-steel ring (inharmonic modes) over a recorded iron clang
for i,(b,m) in enumerate([(1,1),(1.04,17),(.95,8),(1.1,22),(.9,27)]):
    f=np.array([1180,2070,3290,4610,6120,7900])*b*rng.uniform(.99,1.01,6)
    ring=modal(f,[.8,1,.7,.5,.3,.2],[.32,.42,.28,.2,.13,.08],1.3)
    c=trim(rd(f'clang/cast iron clangs - Marker #{m}.wav'),tail=.8); thud=lp(noise(.15)*env(.15,.001,.03),240)
    put(f'anvil_{i+1}',mixs((ring,.42,0),(pit(c,1.15),.75,0),(thud,.8,0)))
for i,m in enumerate([5,12]):
    f=np.array([2350,3900,5600,7800]); ring=modal(f*(1+.05*i),[1,.9,.6,.4],[.9,.7,.4,.25],1.8)
    put(f'anvil_cold_{i+1}',mixs((ring,.6,0),(pit(trim(rd(f'clang/cast iron clangs - Marker #{m}.wav'),tail=1.2),1.5),.7,0)))
for i in range(3):
    put(f'weld_{i+1}',mixs((trim(rd(f'imp/Audio/impactMetal_heavy_00{i}.ogg')),.7,0),(lp(noise(.25)*env(.25,.001,.05),180),1,0),(trim(rd(f'imp/Audio/impactSoft_heavy_00{i}.ogg')),.6,0)))
# --- fire, forge, kiln
put('fire_loop',loop(rd('fire/fire.wav')[SR:SR*13]),.7)
br=np.cumsum(noise(9)); br=hp(br,40); roar=lp(br,420)*(1+.25*lp(noise(9),1.2)*30)
put('forge_loop',loop(norm(roar,.6)+.25*norm(bp(noise(9),300,1400),1)*.5),.7)
x=np.arange(SR*6)/SR; hum=sum(np.sin(2*np.pi*50*k*x)/k**1.1 for k in(1,2,3,4,6)); put('kiln_loop',loop(norm(hum,.5)+.12*norm(lp(noise(6),900),1)),.5)
put('bellows',lp(noise(1.1),700)*np.sin(np.pi*np.linspace(0,1,int(1.1*SR)))**1.5)
# --- quench: splash, violent hiss, boil
b1=rd('boil/cooking_without_cover_01_0.ogg'); spl=trim(rd('splash/splash_05.ogg'))
his=hp(noise(2.6),2200)*env(2.6,.03,.75)*(1+.5*lp(noise(2.6),30)*12)
put('quench_in',mixs((spl,.8,0),(his,.8,.03),(lp(noise(.5)*env(.5,.01,.12),160),.6,0)))
siz=hp(noise(7),1800)*(1+.6*np.clip(lp(noise(7),18)*14,-1,2)); put('sizzle_loop',loop(norm(siz,.55)+norm(b1[SR:SR*8],.8)),.7)
put('boil_loop',loop(b1[SR*8:SR*16]),.7)
put('steam_out',hp(noise(1.2),1500)*env(1.2,.05,.35))
put('water_dunk',mixs((trim(rd('splash/splash_02.ogg')),.9,0),(hp(noise(.7),2500)*env(.7,.01,.15),.5,.04)))
# --- grinder: belt hiss with motor, plus contact scream
t=6; x=np.arange(SR*t)/SR
mot=sum(np.sin(2*np.pi*f*x+rng.uniform(0,6))*a for f,a in((98,1),(196,.7),(294,.45),(1190,.10),(588,.2)))
put('grinder_loop',loop(norm(mot,.35)+norm(bp(noise(t),900,5200),.42)),.55)
scr=norm(bp(noise(t),2600,9500),.6)+norm(bp(noise(t),1500,1900,1),.35)+norm(bp(noise(t),4100,4500,1),.35); scr*=1+.35*np.sin(2*np.pi*23*x)
put('grind_contact',loop(scr),.7)
# --- hand tools
def stroke(t,lo,hi,peak=.45):
    n=noise(t); e=np.interp(np.linspace(0,1,len(n)),[0,.08,peak,.9,1],[0,.7,1,.6,0]); gr=1+.7*np.clip(lp(noise(t),70)*9,-1,1.5); return bp(n,lo,hi)*e*gr
for i,(lo,hi) in enumerate([(1500,5200),(2200,7500),(3200,10500)]): put(f'stone_{i+1}',stroke(.42,lo,hi),.6)
put('strop',mixs((stroke(.38,250,1500),.8,0),(stroke(.38,2500,6000),.15,0)),.6)
for i in range(2): put(f'brush_{i+1}',mixs((stroke(.22,2800,9000,.3),.8,0),(trim(rd('metint/metal_interactions/metal_interaction1.wav'),tail=.2),.12,0)),.55)
put('file',stroke(.35,1800,4600),.55)
# --- blade in the air
for i,(t,f0) in enumerate([(.42,700),(.5,520),(.36,900),(.6,430)]):
    n=noise(t); k=len(n); e=np.sin(np.pi*np.linspace(0,1,k)**.75)**2.2; o=np.zeros(k)
    for j,(a,b) in enumerate(((.5,1),(1,1.9),(1.9,3.6))): # resonant bands that rise then fall with blade speed
        o+=bp(n,f0*a,f0*b)*e**(1+j*.9)*[1,.8,.55][j]
    put(f'whoosh_{i+1}',mixs((o,1,0),(trim(rd(f'swish/swishes/swish-{[1,4,7,11][i]}.wav')),.25,t*.5)),.75)
for i,n in enumerate([1,4,8]): put(f'sword_{i+1}',trim(rd(f'sword/sword - StarNinjas/sword.{n}.ogg')),.8)
put('unsheathe',trim(rd('rpg/kenney_rpgaudio/Audio/drawKnife2.ogg')),.7)
# --- cutting things
def rip(t,lo,hi,rate):
    n=int(t*SR); a=np.zeros(n); k=(rng.random(n)<rate/SR); a[k]=rng.uniform(.4,1,k.sum()); a=sg.lfilter([1],[1,-.985],a*rng.choice([-1,1],n)); return bp(noise(t),lo,hi)*np.interp(np.linspace(0,1,n),[0,.1,.8,1],[0,1,.8,0])*(.5+np.abs(lp(a,300))*6)
for i in range(2): put(f'paper_{i+1}',rip(.34,1800,11000,900),.6)
put('cloth_cut',rip(.4,500,4500,500),.6)
put('rope_cut',mixs((rip(.22,600,5000,700),.7,0),(trim(rd('crack/wood_impact/impactwood03.mp3.flac'),tail=.35),.7,.10)),.8)
for i,n in enumerate(['01','05','12']): put(f'chop_{i+1}',mixs((trim(rd(f'crack/wood_impact/impactwood{n}.mp3.flac'),tail=.8),.9,0),(lp(noise(.12)*env(.12,.001,.03),260),.5,0)))
for i,n in enumerate(['02','06']): put(f'wood_crack_{i+1}',trim(rd(f'crack/wood_impact/crack{n}.mp3.flac'),tail=1.1))
put('bamboo',mixs((pit(trim(rd('crack/wood_impact/impactwood08.mp3.flac'),tail=.6),1.45),.8,0),(modal([620,1330,2100],[1,.5,.3],[.05,.03,.02],.3),.6,0)))
for i,n in enumerate(['01','03','05','07']): put(f'splat_{i+1}',trim(rd(f'squish/impsplat/impactsplat{n}.mp3.flac'),tail=.9))
for i in range(3): put(f'gel_{i+1}',mixs((trim(rd(f'imp/Audio/impactPunch_heavy_00{i}.ogg')),.8,0),(trim(rd(f'splash/slime_0{i+2}.ogg'),tail=.5),.5,.02)))
for i,n in enumerate(['04','08']): put(f'bone_{i+1}',mixs((pit(trim(rd(f'crack/wood_impact/crack{n}.mp3.flac'),tail=.5),1.35),.9,0),(trim(rd('imp/Audio/impactPlank_medium_001.ogg')),.5,0)))
put('drip',trim(rd('splash/bubble_01.ogg')),.5); put('splash',trim(rd('splash/splash_08.ogg')),.8)
put('mail',mixs((trim(rd('mw/keys_03.ogg'),tail=.7),.7,.01),(trim(rd('imp/Audio/impactMetal_medium_002.ogg')),.9,0),(trim(rd('mw/metal_falling_01.ogg'),tail=.7),.3,.05)))
for i in range(2): put(f'plate_{i+1}',mixs((trim(rd(f'imp/Audio/impactPlate_heavy_00{i+1}.ogg')),.9,0),(trim(rd(f'sword/sword_clash.{i+2}.ogg'),tail=1),.6,0)))
put('stone_hit',mixs((trim(rd('imp/Audio/impactMining_001.ogg')),1,0),(trim(rd('sword/sword_clash.5.ogg'),tail=.9),.5,0)))
for i in range(2): put(f'tap_metal_{i+1}',trim(rd(f'imp/Audio/impactMetal_light_00{i+1}.ogg')),.7)
put('snap',mixs((modal([1720,2890,4630,7100],[1,.9,.7,.5],[.5,.35,.2,.12],1.4),.5,0),(hp(noise(.05),1500)*env(.05,.0005,.008),1,0),(trim(rd('clang/cast iron clangs - Marker #21.wav'),tail=1.1),.7,0),(trim(rd('mw/metal_falling_02.ogg'),tail=1.4),.45,.35)))
put('chip',modal([4200,6900,9800],[1,.7,.4],[.22,.12,.06],.6),.6)
put('creak',trim(rd('rpg/kenney_rpgaudio/Audio/creak2.ogg'),tail=1.2)); put('vise',trim(rd('mw/metal_close_01.ogg'),tail=1.0),.7); put('wood_tap',trim(rd('mw/wood_hammer_01.ogg'),tail=.7),.8)
put('leather',trim(rd('rpg/kenney_rpgaudio/Audio/handleSmallLeather.ogg')),.7); put('page',trim(rd('rpg/kenney_rpgaudio/Audio/bookFlip2.ogg')),.6); put('coins',trim(rd('rpg/kenney_rpgaudio/Audio/handleCoins.ogg')),.6)
put('ice',mixs((hp(noise(1.5),3000)*env(1.5,.2,.5),.5,0),(modal([3100,5200,8300],[.6,.5,.3],[.3,.2,.1],.8),.3,.1)),.5)
# --- interface
KI='../kenney-interface-sounds/addons'
fi={os.path.basename(p):os.path.relpath(p,S) for p in glob.glob(S+'/../kenney-interface-sounds/**/*.wav',recursive=True)}
for n,f,g in(('ui_tap','click_002',.35),('ui_back','back_002',.35),('ui_tab','select_002',.35),('ui_toggle','switch_002',.4),('ui_ok','confirmation_002',.45),('ui_bad','error_004',.4),('ui_open','open_002',.35),('ui_close','close_002',.35),('ui_tick','tick_002',.3),('ui_new','confirmation_001',.5)): put(n,trim(rd(fi[f+'.wav'])),g)
def chord(fs,t,dec): return sum(modal([f,f*2.0,f*2.76,f*5.4],[1,.35,.22,.08],[dec,dec*.6,dec*.35,dec*.15],t) for f in fs)
put('win',mixs((chord([293.7],1.8,.7),.6,0),(chord([440],1.7,.7),.6,.12),(chord([587.3],1.8,.8),.7,.24)),.6)
put('fail',mixs((chord([220],1.4,.5),.7,0),(chord([207.7,155.6],1.6,.6),.7,.18)),.55)
put('reveal',mixs((chord([349.2,415.3],1.5,.6),.6,0),(hp(noise(.8),4000)*env(.8,.25,.2),.15,0)),.5)
put('legend',mixs((chord([146.8,220],3,1.4),.7,0),(chord([293.7,440],2.8,1.2),.6,.3),(chord([587.3,740],2.6,1.1),.6,.6)),.65)
# --- quiet ambient music: slow drone in D with soft bells, seamless 48 s
T=48; x=np.arange(SR*T)/SR; m=np.zeros(SR*T)
prog=[(73.42,110,146.83,174.61),(58.27,116.54,146.83,174.61),(65.41,98,130.81,164.81),(55,110,130.81,164.81)]
for i,ch in enumerate(prog):
    s=int(i*12*SR); n=int(16*SR); e=np.sin(np.pi*np.linspace(0,1,n))**.8; y=np.arange(n)/SR
    pad=sum((np.sin(2*np.pi*f*y)+.5*np.sin(2*np.pi*f*1.003*y)+.18*np.sin(2*np.pi*2*f*y+.4*np.sin(2*np.pi*.2*y)))/(1+k*.3) for k,f in enumerate(ch))*e
    m[np.arange(s,s+n)%len(m)]+=pad*.18
    for j,tm in enumerate((2.5,5.0,8.75,11)):
        f=ch[(j+i)%3+1]*(4 if j%2 else 2); b=modal([f,2.76*f,5.4*f],[1,.25,.08],[2.2,.9,.4],5); k=int(s+tm*SR); m[np.arange(k,k+len(b))%len(m)]+=b*.07
    for tm in (0,6): b=modal([52,81],[1,.4],[.35,.2],1.5)+.2*lp(noise(1.5)*env(1.5,.002,.05),300); k=int(s+tm*SR); m[np.arange(k,k+len(b))%len(m)]+=b*.20
put('music_loop',m,.6)
os.makedirs(OUT,exist_ok=True)
def wr(kv):
    n,a=kv; q='3' if n in('music_loop','fire_loop','boil_loop') else '4'
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libvorbis','-q:a',q,f'{OUT}/{n}.ogg'],input=a.astype('<f4').tobytes(),check=True)
with ThreadPoolExecutor(4) as ex: list(ex.map(wr,R.items()))
print(len(R),'sounds',sum(os.path.getsize(p) for p in glob.glob(OUT+'/*.ogg'))/1e6,'MB')
for n,a in R.items():
    if np.isnan(a).any() or len(a)<800: print('BAD',n,len(a))
print({n:(round(len(a)/SR,2),round(20*np.log10(np.sqrt((a**2).mean())),1)) for n,a in R.items()})
