import sys,glob,os,json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
X,OUT=sys.argv[1:3]
T={'walnut':'american_walnut_veneer','oak':'white_oak_veneer','maple':'white_maple_veneer','rosewood':'rosewood_veneer1','ebony':'black_oak_veneer','cherry':'cherry_veneer','olive':'olive_veneer','teak':'teak_veneer',
'leather':'brown_leather','leather_red':'leather_red_02','linen':'rough_linen','hessian':'hessian_230','denim':'denim_fabric','rust':'rust_coarse_01','rusty':'rusty_metal_02','plate':'metal_plate_02','granite':'granite_tile',
'floor':'concrete_floor_worn_001','brick':'castle_brick_07','planks':'dark_wooden_planks','bark':'oak_bark','tatami':'tatami-mat-borderless/textures'}
TINT={'walnut':((.36,.225,.14),2.6),'ebony':((.105,.085,.075),1.8),'oak':((.62,.46,.29),1.5),'olive':((.66,.50,.30),1.7),'cherry':((.60,.33,.19),1.8)}
def f1(d,pat):
    g=glob.glob(f'{X}/{d}/*{pat}*'); return g[0] if g else None
for n,d in T.items():
    c=Image.open(f1(d,'_diff_') or f1(d,'_col')or f1(d,'_albedo')).convert('RGB').resize((1024,1024),Image.LANCZOS)
    if n in TINT:
        a=np.asarray(c).astype('float')/255; g=a.mean(2,keepdims=True); mu=g.mean(); tgt,con=np.array(TINT[n][0]),TINT[n][1]
        a=np.clip(tgt*(1+(g/mu-1)*con)*(1+(a/g-(a/g).mean((0,1)))),0,1); c=Image.fromarray((a*255).astype('uint8'))
    c.save(f'{OUT}/{n}_c.jpg',quality=86)
    nm=f1(d,'nor_gl_1k.jpg')
    if nm: im=Image.open(nm).convert('RGB')
    else: # exr normal: rebuild from the height map
        h=np.asarray(Image.open(f1(d,'_disp_')).convert('F')); h=h/ h.max()
        gx=(np.roll(h,-1,1)-np.roll(h,1,1))*18; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*18
        v=np.dstack([-gx,gy,np.ones_like(h)]); v/=np.linalg.norm(v,axis=2,keepdims=True); im=Image.fromarray(((v*.5+.5)*255).astype('uint8'))
    im.resize((1024,1024) if n in('leather','leather_red','linen','hessian','tatami','denim') else (512,512),Image.LANCZOS).save(f'{OUT}/{n}_n.jpg',quality=88)
    a=f1(d,'_arm_1k.jpg')
    if a: Image.open(a).convert('RGB').resize((512,512),Image.LANCZOS).save(f'{OUT}/{n}_o.jpg',quality=84)
    else: Image.new('RGB',(16,16),(255,200,0)).save(f'{OUT}/{n}_o.jpg')
# ---------- generated materials (numpy, tileable) ----------
N=1024; rng=np.random.default_rng(7)
yy,xx=np.mgrid[0:N,0:N]
def noise(sig,seed=0):
    r=np.random.default_rng(seed).standard_normal((N,N)); s=sig if isinstance(sig,tuple) else (sig,sig)
    r=nd.gaussian_filter(r,s,mode='wrap'); return r/r.std()
def nrm(h,k):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    v=np.dstack([-gx,gy,np.ones_like(h)]); v/=np.linalg.norm(v,axis=2,keepdims=True); return v
def save(n,col,h,k,rough,ao=None,metal=0.0,ns=1024):
    Image.fromarray((np.clip(col,0,1)*255).astype('uint8')).save(f'{OUT}/{n}_c.jpg',quality=88)
    Image.fromarray(((nrm(h,k)*.5+.5)*255).astype('uint8')).resize((ns,ns),Image.LANCZOS).save(f'{OUT}/{n}_n.jpg',quality=90)
    ao=np.ones((N,N)) if ao is None else ao
    m=np.full((N,N),metal) if np.isscalar(metal) else metal
    Image.fromarray((np.clip(np.dstack([ao,rough*np.ones((N,N)),m]),0,1)*255).astype('uint8')).resize((512,512)).save(f'{OUT}/{n}_o.jpg',quality=86)
def mix(a,b,t): t=np.clip(t,0,1)[...,None]; return np.array(a)*(1-t)+np.array(b)*t
sm=lambda x,a,b: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# Canvas Micarta: wavy sanded layer contours with a fabric weave showing through
base=noise(70,1)*.9+noise(24,2)*.25; lay=np.sin((base*3.2+xx/N*2*np.pi*0)*2*np.pi*1.4)
p=8; weave=(np.sin(2*np.pi*xx/p)*np.sin(2*np.pi*yy/p)); warp=np.abs(np.sin(np.pi*xx/p))*((np.floor(xx/p)+np.floor(yy/p))%2)+np.abs(np.sin(np.pi*yy/p))*((np.floor(xx/p)+np.floor(yy/p)+1)%2)
t=sm(lay,-.55,.55); c=mix((.225,.215,.13),(.52,.475,.31),t*.85+.1*noise(3,3)); c*= (0.80+0.28*warp)[...,None]
save('micarta',c,warp*.6+t*.5,1.6,.62-.12*t+.05*noise(2,4))
# G10: glass-fibre laminate, layered black/green with fine diagonal weave, glossy
b2=noise(80,11)*.8+noise(30,12)*.2; l2=sm(np.sin(b2*2*np.pi*2.0),-.25,.25)
d=6; tw=((xx+yy)%(2*d)<d).astype(float); tw=nd.gaussian_filter(tw,.8,mode='wrap')
c=mix((.030,.036,.034),(.10,.175,.13),l2)*(0.82+0.32*tw)[...,None]
save('g10',c,tw*.5+l2*.25,1.3,.42+.06*tw)
# Ray skin (same-gawa): packed white nodules
from scipy.spatial import cKDTree
pts=[];M=30
for i in range(M):
    for j in range(M):
        pts.append(((i+.5+.5*(j%2)+rng.uniform(-.22,.22))*N/M%N,(j+.5+rng.uniform(-.22,.22))*N/M))
pts=np.array(pts); r=rng.uniform(.62,1.0,len(pts)); big=rng.random(len(pts))<.04; r[big]*=1.45
P=np.concatenate([pts+np.array([a*N,b*N]) for a in(-1,0,1) for b in(-1,0,1)]); R=np.tile(r,9)
tr=cKDTree(P); dd,ii=tr.query(np.dstack([xx,yy]).reshape(-1,2),k=3)
q=dd/(R[ii]*N/M*.60); hh=np.sqrt(np.clip(1-q.min(1)**2,0,1)).reshape(N,N)
c=mix((.46,.42,.35),(.93,.905,.84),sm(hh,.05,.6))*(1+.03*noise(5,5))[...,None]
save('rayskin',c,hh,9.0,.62-.32*sm(hh,.4,.95),ao=.55+.45*sm(hh,0,.5))
# Bone / stag: long furrows, cream to brown in the grooves
g=noise((3,90),21)*.6+noise((8,160),22)*.7+noise((1.5,40),23)*.3; gr=sm(g,-1.4,.4)
c=mix((.33,.21,.12),(.86,.78,.62),gr); c=c*(1+.05*noise((2,60),24))[...,None]
save('stag',c,gr+.12*noise((2,50),25),7,.5-.1*gr,ao=.6+.4*gr)
# Forge scale: flaky grey-black oxide with red-brown patches
f=noise(18,31)*.6+noise(6,32)*.35+noise(2,33)*.2; fl=sm(f,-.1,.12)
c=mix((.105,.095,.09),(.235,.225,.222),fl); c=c*(1-.5*sm(noise(40,34),.8,2)[...,None]*np.array([0,.35,.5]))*(1+.07*noise(1.2,35))[...,None]
save('scale',c,fl*.8+.25*noise(3,36),3.2,.78-.2*fl,metal=.55)
# Wrought/anvil iron: worn, dinged dark steel
f=noise(30,41)*.5+noise(9,42)*.25; ding=np.zeros((N,N))
for _ in range(70):
    x,y,rr=rng.uniform(0,N),rng.uniform(0,N),rng.uniform(5,20); dx=(xx-x+N/2)%N-N/2; dy=(yy-y+N/2)%N-N/2; ding-=np.exp(-(dx**2+dy**2)/rr**2)*rng.uniform(.4,1)
c=mix((.17,.165,.16),(.34,.335,.33),sm(f,-.6,.9))*(1+.05*noise(1.0,43)+.06*noise((1,18),44))[...,None]
save('iron',c,ding+.10*noise(2,45),4.5,.50+.10*noise(12,46)*.6,metal=.95)
# Charcoal bed: lumps (colour drives emission mask in alpha-free way: B of _o is unused)
pts=rng.uniform(0,N,(260,2)); P=np.concatenate([pts+np.array([a*N,b*N]) for a in(-1,0,1) for b in(-1,0,1)])
dd,ii=cKDTree(P).query(np.dstack([xx,yy]).reshape(-1,2),k=2); e=((dd[:,1]-dd[:,0])/28).reshape(N,N); cell=(ii[:,0]%260).reshape(N,N)
v=rng.uniform(.6,1.2,260)[cell]; h=np.clip(e,0,1)**.6*v+.12*noise(4,51)
c=mix((.02,.018,.017),(.13,.12,.115),h*.75+.12*noise(2,52))
save('coal',c,h,6,.9)
Image.fromarray((np.clip(1-e*1.25,0,1)*255).astype('uint8')).resize((512,512)).save(f'{OUT}/coal_glow.png')
# Ground steel micro-scratch normal + grey variation, grain across the blade
s=noise((60,.7),61)*.7+noise((120,1.4),62)*.5
Image.fromarray(((nrm(s,.35)*.5+.5)*255).astype('uint8')).save(f'{OUT}/ground_n.png'); 
s=noise(1.1,63)*.4+noise(5,64)*.5
Image.fromarray(((nrm(s,.6)*.5+.5)*255).astype('uint8')).resize((512,512)).save(f'{OUT}/etch_n.png')
# general noise (R fine, G mid, B broad, A cell) used by blade and gel shaders
ch=[(noise(1.2,71)*.18+.5),(noise(7,72)*.2+.5),(noise(40,73)*.22+.5)]
Image.fromarray((np.clip(np.dstack(ch),0,1)*255).astype('uint8')).resize((512,512)).save(f'{OUT}/noise.png')
# twisted cord strand (paracord braid) tile
u=xx/N*8; v=yy/N*8; a=np.sin(np.pi*(u+v)); b=np.sin(np.pi*(u-v)); top=((np.floor(u+v)+np.floor(u-v))%2); h=np.where(top>0,np.abs(a),np.abs(b))
c=mix((.05,.06,.09),(.20,.23,.33),h*.9)*(1+.10*noise((1,3),81))[...,None]
save('cord',c,h+.08*noise(1,82),5,.85,ao=.5+.5*h)
# silk braid (tsuka-ito): diagonal fine ribs, neutral so it can be tinted
rib=np.abs(np.sin(2*np.pi*(xx+yy*.35)/16))*(.75+.25*np.abs(np.sin(2*np.pi*yy/32)))
c=mix((.30,.30,.30),(.95,.95,.95),rib)
save('silk',c,rib,2.6,.55+.15*rib,ao=.55+.45*rib)
print(sum(os.path.getsize(p) for p in glob.glob(OUT+'/*'))/1e6,'MB',len(os.listdir(OUT)))
