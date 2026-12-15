import numpy as np, math, random
from PIL import Image, ImageDraw
OLC='#0a0d12'
BAYER=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16.0
def hx(c): c=c.lstrip('#'); return tuple(int(c[i:i+2],16) for i in (0,2,4))
def hexs(r,g,b): return '#%02x%02x%02x'%(max(0,min(255,int(r))),max(0,min(255,int(g))),max(0,min(255,int(b))))
def shade(c,f): r,g,b=hx(c); return hexs(r*f,g*f,b*min(1,f+0.12))
def light(c,f=0.2): r,g,b=hx(c); return hexs(r+(255-r)*f,g+(255-g)*f,b+(255-b)*f)
def mix(a,b,t): a=hx(a);b=hx(b); return hexs(*(a[i]+(b[i]-a[i])*t for i in range(3)))
class C:
    def __init__(s,W,H,bg=None):
        s.W,s.H=W,H; s.a=np.zeros((H,W,4),np.uint8)
        if bg: s.a[:,:,:3]=hx(bg); s.a[:,:,3]=255
    def put(s,m,c):
        s.a[m,0],s.a[m,1],s.a[m,2]=hx(c); s.a[m,3]=255
    def px(s,x,y,c):
        if 0<=x<s.W and 0<=y<s.H: s.a[y,x,:3]=hx(c); s.a[y,x,3]=255
    def img(s): return Image.fromarray(s.a.copy(),'RGBA')
    def mask(s): return s.a[:,:,3]>0
    def paste(s,o,dx=0,dy=0):
        im=s.img(); im.alpha_composite(o.img() if isinstance(o,C) else o,(dx,dy)); s.a=np.array(im)
    def copy(s):
        n=C(s.W,s.H); n.a=s.a.copy(); return n
def Z(W,H): return np.zeros((H,W),bool)
def mpoly(W,H,pts):
    im=Image.new('1',(W,H),0); ImageDraw.Draw(im).polygon([tuple(map(int,p)) for p in pts],fill=1); return np.array(im,bool)
def mrect(W,H,x0,y0,x1,y1):
    m=Z(W,H); m[max(0,int(y0)):max(0,int(y1)+1), max(0,int(x0)):max(0,int(x1)+1)]=True; return m
def mell(W,H,x0,y0,x1,y1):
    im=Image.new('1',(W,H),0); ImageDraw.Draw(im).ellipse([int(x0),int(y0),int(x1),int(y1)],fill=1); return np.array(im,bool)
def mline(W,H,pts,w=1):
    im=Image.new('1',(W,H),0); ImageDraw.Draw(im).line([tuple(map(int,p)) for p in pts],fill=1,width=w); return np.array(im,bool)
def nb(m,dx,dy):
    H,W=m.shape; o=np.zeros_like(m)
    ys=slice(max(0,-dy),min(H,H-dy)); yd=slice(max(0,dy),min(H,H+dy))
    xs=slice(max(0,-dx),min(W,W-dx)); xd=slice(max(0,dx),min(W,W+dx))
    o[ys,xs]=m[yd,xd]; return o
def checker(m,phase=0):
    H,W=m.shape; yy,xx=np.mgrid[0:H,0:W]; return ((xx+yy+phase)%2==0)
def obj(c,m,col,outline=True,shading=True,hl=True,olc=OLC,deep=0.62,mid=0.8,hlf=0.22):
    if not m.any(): return
    if not shading:
        c.put(m,col)
    else:
        e1=m&((~nb(m,1,0))|(~nb(m,0,1)))
        e2=m&~e1&((~nb(m,2,0))|(~nb(m,0,2)))
        e3=m&~e1&~e2&((~nb(m,3,0))|(~nb(m,0,3)))&checker(m)
        h=m&~e1&~e2&((~nb(m,-1,0))|(~nb(m,0,-1)))
        c.put(m,col); c.put(e3|e2,shade(col,mid)); c.put(e1,shade(col,deep))
        if hl: c.put(h&~e3,light(col,hlf))
    if outline:
        d=nb(m,1,0)|nb(m,-1,0)|nb(m,0,1)|nb(m,0,-1)
        c.put(d&~m,olc)
def grad(c,y0,y1,cols,x0=0,x1=None,m=None):
    x1=c.W-1 if x1 is None else x1
    n=len(cols)-1
    for y in range(max(0,y0),min(c.H,y1+1)):
        t=(y-y0)/max(1,(y1-y0))*n; i=min(n-1,int(t)); f=t-i
        for x in range(max(0,x0),min(c.W,x1+1)):
            if m is not None and not m[y,x]: continue
            col=cols[i+1] if f>BAYER[y%4][x%4] else cols[i]
            c.px(x,y,col)
def glow(c,cx,cy,r,col,strength=0.5):
    for y in range(int(cy-r),int(cy+r)+1):
        for x in range(int(cx-r),int(cx+r)+1):
            if not(0<=x<c.W and 0<=y<c.H): continue
            d=math.hypot(x-cx,y-cy)/r
            if d<1 and c.a[y,x,3]>0:
                t=(1-d)*strength
                if t>BAYER[y%4][x%4]*0.9:
                    base=hexs(*c.a[y,x,:3]); c.px(x,y,mix(base,col,min(1,t+0.25)))
def cloud(c,cx,cy,w,h,top,bottom,seed=0,wrap=False,outline=None):
    rnd=random.Random(seed); m=Z(c.W,c.H)
    k=max(3,int(w/10))
    for i in range(k):
        ex=cx-w/2+rnd.random()*w; ey=cy-rnd.random()*h*0.5
        rw=w*(0.18+rnd.random()*0.18); rh=h*(0.45+rnd.random()*0.4)
        for off in ((0,-c.W,c.W) if wrap else (0,)):
            m|=mell(c.W,c.H,ex-rw+off,ey-rh/2,ex+rw+off,ey+rh/2)
    m|=mrect(c.W,c.H,cx-w/2+w*0.1,cy-1,cx+w/2-w*0.1,cy+h*0.25) if not wrap else Z(c.W,c.H)
    ys=np.mgrid[0:c.H,0:c.W][0]
    lower=ys>(cy+h*0.05)
    c.put(m,top)
    sh=m&lower&(checker(m)|(ys>cy+h*0.18))
    c.put(sh,bottom)
    edge=m&~nb(m,0,-1)
    c.put(edge,light(top,0.4))
    if outline:
        d=nb(m,1,0)|nb(m,-1,0)|nb(m,0,1)|nb(m,0,-1); c.put(d&~m,outline)
    return m
def sheet(frames,horizontal=True):
    W,H=frames[0].W,frames[0].H
    out=Image.new('RGBA',(W*len(frames),H) if horizontal else (W,H*len(frames)),(0,0,0,0))
    for i,f in enumerate(frames): out.alpha_composite(f.img(),(i*W,0) if horizontal else (0,i*H))
    return out
