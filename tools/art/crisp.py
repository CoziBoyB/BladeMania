import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from ss import *
OUT='#120e18'
def hl2(c): return mix(light(c,0.34),'#fff4d0',0.2)
def sh2(c): return mix(shade(c,0.74),'#3a1e58',0.2)
def dp2(c): return mix(shade(c,0.55),'#24123e',0.3)
class Crisp(Fig):
    def render(s,**k):
        H,W=s.H,s.W
        key=(s.lab.astype(np.int64)*4+s.tone).reshape(H,S,W,S).transpose(0,2,1,3).reshape(H,W,S*S)
        res=np.zeros((H,W),np.int64)
        for y in range(H):
            for x in range(W):
                v,cnt=np.unique(key[y,x],return_counts=True); res[y,x]=v[np.argmax(cnt)]
        lab=res//4; tone=res%4; c=C(W,H)
        for i,col in s.cols.items():
            o=s.opts[i]
            if o.get('skin'): fns=((0,lambda c_:c_),(1,lambda c_:mix(shade(c_,0.86),'#c8585a',0.24)),(2,lambda c_:mix(shade(c_,0.74),'#a04050',0.28)),(3,lambda c_:light(c_,0.16)))
            elif o['glow']: fns=((0,lambda c_:c_),(1,lambda c_:c_),(2,lambda c_:c_),(3,lambda c_:light(c_,0.5)))
            else: fns=((0,lambda c_:c_),(1,sh2),(2,dp2),(3,hl2))
            for t,fn in fns:
                m=(lab==i)&(tone==t)
                if m.any(): c.put(m,fn(col))
        for y in range(H):
            for x in range(W):
                v=lab[y,x]
                if v==0 or s.opts[v]['glow'] or s.opts[v].get('noline'): continue
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    xx,yy=x+dx,y+dy
                    w_=lab[yy,xx] if 0<=xx<W and 0<=yy<H else 0
                    if 0<w_<v and not s.opts[w_].get('noline'):
                        c.px(x,y,mix(shade(s.cols[v],0.4),OUT,0.35)); break
        sil=lab>0
        ring=(nb(sil,1,0)|nb(sil,-1,0)|nb(sil,0,1)|nb(sil,0,-1))&~sil
        c.put(ring,OUT); s.lab_lo=lab
        return c
def E(sp): return 44-sp
def mir(pts): return [(44-x,y) for x,y in pts]
_shape,_ell,_paint=Fig.shape,Fig.ellipse,Fig.paint
def _sh(s,pts,*a,**k): return _shape(s,[(x+getattr(s,'dx',0),y+getattr(s,'dy',0)) for x,y in pts],*a,**k)
def _el(s,x0,y0,x1,y1,*a,**k): d=getattr(s,'dy',0); e=getattr(s,'dx',0); return _ell(s,x0+e,y0+d,x1+e,y1+d,*a,**k)
def _pt(s,pts,*a,**k): d=getattr(s,'dy',0); e=getattr(s,'dx',0); return _paint(s,[(x+e,y+d) for x,y in pts],*a,**k)
Crisp.shape,Crisp.ellipse,Crisp.paint=_sh,_el,_pt
class Off:
    def __init__(s,c,dy,dx=0): s.c=c; s.dy=dy; s.dx=dx
    def px(s,x,y,col): s.c.px(x+s.dx,y+s.dy,col)
