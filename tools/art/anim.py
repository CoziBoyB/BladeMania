"""Animation frames built from a chibi spec. Sheet layout matches assets/index.json:
rows idle(2) attack(3) hit(2) defeat(2), one CELL per frame, figure bottom-centred."""
import numpy as np
from PIL import Image
from chibi import ch
CELL=(56,60); WAIST=48   # rows above WAIST (canvas y) count as upper body
def _arr(c): return np.array(c.img())
def bob(a,dy=1):
    o=a.copy(); top=a[:WAIST].copy(); o[:WAIST+dy]=0; o[dy:WAIST+dy]=np.where(top[...,3:4]>0,top,o[dy:WAIST+dy]); return o
def lean(a,k):
    """shift each upper row sideways: k px at the top of the head, 0 at the waist (k<0 leans toward the foe on screen-left)"""
    o=np.zeros_like(a); H=a.shape[0]
    for y in range(H):
        s=int(round(k*max(0,WAIST-y)/WAIST)); row=np.roll(a[y],s,axis=0)
        if s>0: row[:s]=0
        elif s<0: row[s:]=0
        o[y]=row
    return o
def shift(a,dx):
    o=np.roll(a,dx,axis=1)
    if dx>0: o[:,:dx]=0
    elif dx<0: o[:,dx:]=0
    return o
def swoosh(a):
    """pale crescent slash in front of the figure (screen-left)"""
    o=a.copy(); H,W=a.shape[:2]; yy,xx=np.mgrid[0:H,0:W]
    d=np.hypot(xx-16,yy-30); outer=(d<=20)&(d>=17)&(xx<10)&(yy>8)&(yy<48)
    inner=(d<17)&(d>=15.5)&(xx<9)&(yy>12)&(yy<44)
    empty=a[...,3]==0
    o[outer&empty]=(255,250,224,255); o[inner&empty]=(159,216,255,255)
    return o
def lie(a): return np.rot90(a,-1).copy()
def cell(a):
    """place the canvas at a fixed spot (bottom-centred) so motion between frames is kept"""
    im=Image.fromarray(np.ascontiguousarray(a),'RGBA'); W,H=CELL
    out=Image.new('RGBA',CELL,(0,0,0,0)); out.alpha_composite(im,((W-im.width)//2,H-im.height)); return out
def frames(spec):
    k=dict(spec); k.pop('name',None)
    base=_arr(ch(**k)); kh=dict(k,eyes='hurt',mouth='open'); kk=dict(k,eyes='ko',mouth='flat')
    hurt=_arr(ch(**kh)); ko=_arr(ch(**kk))
    return {'idle':[base,bob(base)],
            'attack':[shift(lean(base,2),2),swoosh(shift(lean(base,-3),-3)),shift(lean(base,-1),-1)],
            'hit':[shift(lean(hurt,2),2),shift(hurt,1)],
            'defeat':[bob(hurt,3),lie(ko)]}
ROWS=['idle','attack','hit','defeat']
def sheet(spec):
    fr=frames(spec); W,H=CELL; cols=max(len(v) for v in fr.values())
    sh=Image.new('RGBA',(W*cols,H*len(ROWS)),(0,0,0,0))
    for r,name in enumerate(ROWS):
        for i,a in enumerate(fr[name]): sh.alpha_composite(cell(a),(i*W,r*H))
    return sh,{n:len(fr[n]) for n in ROWS}
