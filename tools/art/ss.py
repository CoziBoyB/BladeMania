# Supersampled region renderer: draw smooth shapes at S x size, cel-shade, downsample by mode, outline, rim-light.
from px import *
from PIL import ImageDraw
S=4
def cr(pts,closed=True,n=10):
    P=list(pts); out=[]
    if closed: P=[P[-1]]+P+[P[0],P[1]]
    else: P=[P[0]]+P+[P[-1]]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1],P[i],P[i+1],P[i+2]
        for t in [k/n for k in range(n)]:
            t2,t3=t*t,t*t*t
            out.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in (0,1)))
    if not closed: out.append(P[-2])
    return out
def hue_sh(c): return mix(shade(c,0.70),'#2a1e48',0.22)
def hue_dp(c): return mix(shade(c,0.52),'#1e1438',0.3)
def hue_hl(c): return mix(light(c,0.28),'#fff2cc',0.25)
class Fig:
    def __init__(s,W,H):
        s.W,s.H=W,H; s.HW,s.HH=W*S,H*S
        s.lab=np.zeros((s.HH,s.HW),np.int32); s.tone=np.zeros((s.HH,s.HW),np.int8)
        s.cols={}; s.n=0; s.opts={}
    def _m(s,draw):
        im=Image.new('L',(s.HW,s.HH),0); d=ImageDraw.Draw(im); draw(d); return np.array(im)>0
    def shape(s,pts,col,smooth=True,glow=False,band=(9,11),depth=True):
        P=cr(pts) if smooth else pts
        m=s._m(lambda d:d.polygon([(x*S,y*S) for x,y in P],fill=255))
        return s.region(m,col,glow,band,depth)
    def ellipse(s,x0,y0,x1,y1,col,glow=False,band=(6,7)):
        m=s._m(lambda d:d.ellipse([x0*S,y0*S,x1*S,y1*S],fill=255)); return s.region(m,col,glow,band)
    def region(s,m,col,glow=False,band=(9,11),depth=True):
        s.n+=1; i=s.n; s.cols[i]=col; s.opts[i]=dict(glow=glow)
        s.lab[m]=i; s.tone[m]=0
        if not glow:
            bx,by=band
            sh=m&~nb(m,-bx,-by)            # far from light (light at top-left): pixel whose up-left offset leaves region
            sh=m&~nb(m,bx,by)
            s.tone[sh]=1
            if depth:
                dp=m&~nb(m,bx//2,by//2); s.tone[dp]=2
            hl=m&~nb(m,-3,-3)&~sh; s.tone[hl]=3
        return i
    def paint(s,pts,i,tone,width=None,smooth=True,closed=False):
        """paint tone onto existing region i along a polyline (width in target px) or a filled polygon"""
        if width:
            P=cr(pts,closed=False) if smooth and len(pts)>2 else pts
            m=s._m(lambda d:d.line([(x*S,y*S) for x,y in P],fill=255,width=int(width*S)))
        else:
            P=cr(pts) if smooth else pts
            m=s._m(lambda d:d.polygon([(x*S,y*S) for x,y in P],fill=255))
        m&=(s.lab==i); s.tone[m]=tone
    def grad(s,i,strength=0.25): s.opts[i]['grad']=strength
    def skin(s,i): s.opts[i]['skin']=True
    def render(s,rim='#bfe4ff',outline=True):
        H,W=s.H,s.W
        key=(s.lab.astype(np.int64)*4+s.tone).reshape(H,S,W,S).transpose(0,2,1,3).reshape(H,W,S*S)
        # mode per block
        res=np.zeros((H,W),np.int64)
        for y in range(H):
            for x in range(W):
                v,cnt=np.unique(key[y,x],return_counts=True); res[y,x]=v[np.argmax(cnt)]
        lab=res//4; tone=res%4
        c=C(W,H)
        for i,col in s.cols.items():
            fns=((0,lambda c_:c_),(1,lambda c_:mix(shade(c_,0.86),'#c0605a',0.22)),(2,lambda c_:mix(shade(c_,0.76),'#a04a4a',0.25)),(3,lambda c_:light(c_,0.14))) if s.opts[i].get('skin') else ((0,lambda c_:c_),(1,hue_sh),(2,hue_dp),(3,hue_hl))
            for t,fn in fns:
                m=(lab==i)&(tone==t)
                if s.opts[i]['glow'] and t: fn=lambda c_:c_ if t!=3 else light(c_,0.4)
                if m.any(): c.put(m,fn(col))
        s.lab_lo=lab
        for i,o in s.opts.items():
            g=o.get('grad')
            if not g: continue
            m=lab==i; ys=np.where(m)[0]
            if not len(ys): continue
            y0,y1=ys.min(),ys.max()
            for y,x in zip(*np.where(m)):
                t=(y-y0)/max(1,y1-y0)*g
                if t>BAYER[y%4][x%4]*0.9+0.05:
                    c.px(x,y,mix(hexs(*c.a[y,x,:3]),'#141030',0.28))
        if outline:
            L=lab
            for y in range(H):
                for x in range(W):
                    v=L[y,x]
                    if v==0: continue
                    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                        xx,yy=x+dx,y+dy; w_=L[yy,xx] if 0<=xx<W and 0<=yy<H else 0
                        if w_<v and not s.opts[v]['glow']:
                            c.px(x,y,'#140c18' if w_==0 else mix(shade(s.cols[v],0.38),'#140c18',0.3)); break
        if rim:
            Lm=lab>0
            edge=Lm&~nb(Lm,-1,0)
            for y,x in zip(*np.where(edge)):
                if x+1<W and lab[y,x+1]>0 and not s.opts[lab[y,x+1]]['glow']:
                    base=hexs(*c.a[y,x+1,:3]); c.px(x+1,y,mix(base,rim,0.45))
        return c
