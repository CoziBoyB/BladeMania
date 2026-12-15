"""HD dialogue portraits, 128 x 160 (point pose: 160 x 160, extended 32 px to the left).
portrait(spec, pose, expr, blink, talk) -> px.C.  Rules: docs/ART_STYLE_GUIDE.md section 3."""
from head import *
W,H=128,160
def neck(f,s):
    n=f.shape([(55,64),(73,64),(75,92),(64,100),(53,92)],s.get('neckc',shade(s['sk'],0.92)))
    f.paint([(54,64),(74,64),(73,78),(64,84),(55,78)],n,1); f.paint([(56,64),(72,64),(70,70),(58,70)],n,2); f.skin(n)
def body(f,s,pose='crossed'):
    cc=s['coat']; cd=s.get('coatd',shade(cc,0.72)); tr=s.get('trim','#d1a63e'); sh=s.get('shirt','#f2ece0'); k=s.get('shoulders',1.0)
    X=lambda pts:[(64+(x-64)*k,y) for x,y in pts]
    o=s['outfit']
    base=cc if o!='apron' else sh
    if pose=='crossed':   # narrower torso: the folded arms form the outer silhouette, so nothing bulges past them
        coat=f.shape(X([(20,160),(20,126),(26,108),(38,97),(52,92),(76,92),(90,97),(102,108),(108,126),(108,160)]),base,band=(14,16))
    else:
        coat=f.shape(X([(6,160),(8,124),(16,106),(34,96),(52,92),(76,92),(94,96),(112,106),(120,124),(122,160)]),base,band=(14,16))
    f.grad(coat,0.5)
    neck(f,s)
    if o=='naval':
        f.shape([(46,90),(54,84),(64,102),(74,84),(82,90),(80,104),(64,114),(48,104)],cd)
        cr=f.shape([(56,96),(72,96),(76,108),(70,126),(64,132),(58,126),(52,108)],sh,band=(5,6))
        f.paint([(60,100),(63,118),(62,128)],cr,1,width=1.0); f.paint([(68,100),(65,118),(66,128)],cr,1,width=1.0)
        f.shape([(48,104),(64,134),(56,160),(34,160),(40,126)],cd,band=(8,10)); f.shape([(80,104),(64,134),(72,160),(94,160),(88,126)],cd,band=(8,10))
        for x0 in (12,86): f.shape([(x0,100),(x0+6,92),(x0+24,90),(x0+31,96),(x0+29,104),(x0+2,106)],tr,band=(5,6))
        f.shape([(30,104),(34,104),(50,122),(60,132),(58,135),(46,124)],tr,band=(3,3),depth=False)
    if o=='suit':
        f.shape([(50,92),(78,92),(72,132),(64,142),(56,132)],sh,band=(4,5))
        f.shape([(50,90),(58,94),(60,102),(52,100)],sh,band=(2,2)); f.shape([(78,90),(70,94),(68,102),(76,100)],sh,band=(2,2))
        t=f.shape([(61,97),(67,97),(68,104),(67,134),(64,139),(61,134),(60,104)],s.get('tie',tr),band=(3,3)); f.paint([(61,98),(67,98),(66,102),(62,102)],t,1)
        f.shape(X([(50,94),(64,140),(56,160),(30,160),(40,118)]),cd,band=(8,10)); f.shape(X([(78,94),(64,140),(72,160),(98,160),(88,118)]),cd,band=(8,10))
    if o=='jumpsuit':
        f.paint([(64,104),(64,160)],coat,2,width=1.0)
        f.shape([(48,88),(80,88),(84,100),(64,110),(44,100)],s.get('scarf','#9a2c34'),band=(5,6))
        f.shape([(66,100),(76,98),(84,124),(76,128)],s.get('scarf','#9a2c34'),band=(4,5))
        for a,b in (((26,104),(50,160)),((102,104),(78,160))): f.shape([(a[0]-3,a[1]),(a[0]+3,a[1]),(b[0]+3,b[1]),(b[0]-3,b[1])],'#5a3a24',smooth=False,band=(2,2))
        f.shape([(44,136),(56,136),(56,146),(44,146)],'#c9a24a',smooth=False,band=(2,2))
    if o=='apron':
        f.shape([(52,92),(76,92),(70,108),(64,112),(58,108)],shade(sh,0.85),band=(3,3))
        ap=f.shape([(40,122),(88,122),(92,160),(36,160)],cc,band=(8,9))
        f.shape([(40,122),(47,122),(50,92),(44,92)],cc,smooth=False,band=(2,2)); f.shape([(88,122),(81,122),(78,92),(84,92)],cc,smooth=False,band=(2,2))
        f.shape([(50,134),(78,134),(78,150),(50,150)],shade(cc,0.85),smooth=False,band=(3,3))
        for x0 in (46,66):
            f.ellipse(x0,94,x0+16,108,'#3a3a40',band=(3,3)); f.ellipse(x0+3,97,x0+13,105,'#f6b84a',glow=True)
        f.shape([(60,98),(68,98),(68,102),(60,102)],'#3a3a40',smooth=False,band=(1,1))
    if o=='longcoat':
        f.shape([(52,92),(76,92),(70,128),(64,136),(58,128)],sh,band=(4,5))
        f.shape([(36,98),(46,66),(56,88),(54,108)],cd,band=(5,6)); f.shape([(92,98),(82,66),(72,88),(74,108)],cd,band=(5,6))
        f.shape(X([(54,104),(64,136),(58,160),(34,160),(42,122)]),cd,band=(8,10)); f.shape(X([(74,104),(64,136),(70,160),(94,160),(86,122)]),cd,band=(8,10))
    if o=='gown':
        jb=f.shape([(54,92),(74,92),(80,110),(74,126),(64,134),(54,126),(48,110)],sh,band=(5,6))
        for y in (100,108,116,124): f.paint([(52,y),(64,y+4),(76,y)],jb,1,width=0.9)
        f.shape(X([(48,98),(62,136),(54,160),(30,160),(38,120)]),cd,band=(8,10)); f.shape(X([(80,98),(66,136),(74,160),(98,160),(90,120)]),cd,band=(8,10))
        for pts in (X([(48,98),(62,136),(60,138),(46,100)]),X([(80,98),(66,136),(68,138),(82,100)])): f.shape(pts,tr,smooth=False,band=(1,1),depth=False)
        f.shape([(52,92),(76,92),(76,94),(52,94)],tr,smooth=False,band=(1,1),depth=False)
    return coat
def arms(f,s,pose):
    k=s.get('shoulders',1.0); _sh=f.shape; _el=f.ellipse
    f.shape=lambda pts,*a,**kw:_sh([(64+(x-64)*k,y) for x,y in pts],*a,**kw)
    f.ellipse=lambda x0,y0,x1,y1,*a,**kw:_el(64+(x0-64)*k,y0,64+(x1-64)*k,y1,*a,**kw)
    try: _arms(f,s,pose)
    finally: f.shape=_sh; f.ellipse=_el
def _arms(f,s,pose):
    cc=s['coat'] if s['outfit']!='apron' else s.get('shirt'); hand=s.get('glove',s['sk']); cuff=s.get('cuff',s.get('trim','#d1a63e'))
    if s.get('sleeve'): cc=s['sleeve']
    if pose=='crossed':
        # each arm (upper arm + its forearm) is ONE shape, so no seam at the elbow and no extra lumps at the sides
        k=s.get('shoulders',1.0)
        def arm(polys,col,band=(7,9)):
            m=None
            for P in polys:
                Q=[(64+(x-64)*k+f.ox,y+f.oy) for x,y in cr(P)]
                mm=f._m(lambda d,Q=Q:d.polygon([(x*S,y*S) for x,y in Q],fill=255)); m=mm if m is None else (m|mm)
            return f.region(m,col,band=band)
        back=arm([[(118,103),(110,98),(98,98),(94,118),(96,138),(104,150),(116,154),(121,142),(122,122)],[(118,136),(112,152),(44,142),(40,128)]],cc)
        f.paint([(108,112),(106,134)],back,1,width=1.0)
        h1=f.shape([(34,122),(44,120),(47,133),(37,138)],hand,band=(3,3)); f.shape([(42,124),(48,126),(48,135),(42,135)],cuff,band=(2,2))
        front=arm([[(10,103),(18,98),(30,98),(34,118),(32,138),(24,150),(12,154),(7,142),(6,122)],[(10,138),(22,156),(92,150),(94,134)]],cc)
        f.paint([(20,112),(22,134)],front,1,width=1.0); f.paint([(40,150),(84,144)],front,1,width=1.0)
        f.shape([(82,132),(90,130),(92,142),(84,144)],cuff,band=(2,2)); h2=f.shape([(88,126),(100,124),(102,136),(92,141)],hand,band=(3,3))
        if hand==s['sk']: f.skin(h1); f.skin(h2)
        if s['outfit']=='naval':
            for x0 in (12,86): f.shape([(x0,100),(x0+6,92),(x0+24,90),(x0+31,96),(x0+29,104),(x0+2,106)],s['trim'],band=(5,6))
    elif pose in ('down','prop'):
        f.shape([(118,104),(98,99),(94,126),(96,160),(116,160),(121,132)],cc,band=(7,9))
        if pose=='down': f.shape([(10,104),(30,99),(34,126),(32,160),(12,160),(7,132)],cc,band=(7,9))
        else:
            f.shape([(10,104),(30,99),(32,124),(30,148),(12,152),(7,130)],cc,band=(7,9))
            prop(f,s,'behind')
            f.shape([(12,146),(28,156),(54,134),(44,120)],cc,band=(6,8))
            f.shape([(40,122),(48,118),(54,130),(46,134)],cuff,band=(2,2))
            h=f.ellipse(44,112,60,130,hand,band=(4,4))
            if hand==s['sk']: f.skin(h)
            prop(f,s,'front')
    elif pose=='point':
        f.shape([(104,108),(118,118),(124,160),(100,160)],cc,band=(8,10))
        a=f.shape([(32,98),(36,114),(-12,112),(-16,100)],cc,band=(6,8)); f.paint([(10,104),(-8,104)],a,1,width=1.0)
        f.shape([(-18,97),(-12,96),(-11,113),(-18,114)],cuff,band=(2,2))
        f.shape([(-25,96),(-15,95),(-13,109),(-23,110),(-26,104)],hand,band=(3,3))
        f.shape([(-32,99),(-23,98),(-23,102),(-32,103)],hand,smooth=False,band=(1,1)); f.shape([(-21,93),(-16,92),(-16,96),(-21,97)],hand,smooth=False,band=(1,1))
def prop(f,s,layer):
    p=s.get('prop')
    if p=='ledger' and layer=='behind':
        b=f.shape([(18,112),(58,106),(64,152),(24,158)],'#6a2a22',smooth=False,band=(6,7)); f.shape([(20,114),(58,108),(59,112),(21,118)],'#d1a63e',smooth=False,band=(1,1),depth=False)
        f.shape([(56,108),(62,106),(68,150),(63,152)],'#efe6d0',smooth=False,band=(2,2))
    if p in ('wrench','pin') and layer=='behind':
        if p=='wrench':
            f.shape([(46,124),(52,120),(28,74),(22,78)],'#9aa2ac',band=(3,3))
            f.shape([(12,60),(24,58),(24,68),(30,66),(30,58),(38,60),(36,76),(28,84),(18,82),(10,72)],'#9aa2ac',smooth=False,band=(4,4))
        else:
            f.shape([(46,126),(54,122),(32,78),(26,80)],'#8a5a36',band=(3,3)); f.ellipse(18,62,36,84,'#a5744a',band=(4,4))
    if p=='pistol' and layer=='front':
        f.shape([(44,116),(52,112),(58,120),(54,124)],'#3a2a20',smooth=False,band=(2,2))
        f.shape([(46,114),(44,82),(52,80),(56,112)],'#5a5e6a',band=(3,3)); f.shape([(45,82),(53,80),(53,86),(45,88)],'#b8bec6',smooth=False,band=(2,2))
    if p=='fan' and layer=='front':
        fan=f.shape([(52,122),(20,104),(22,92),(30,84),(42,80),(54,82),(64,90)],s.get('fanc','#f4b8c4'),band=(4,5))
        for a in ((24,98),(30,88),(40,83),(52,84),(60,90)): f.paint([(52,122),a],fan,1,width=0.8)
        f.shape([(48,118),(56,118),(56,126),(48,126)],'#d1a63e',smooth=False,band=(1,1))
_cache={}
def base(s,pose):
    key=(s['id'],pose)
    if key in _cache: return _cache[key].copy()
    ox=32 if pose=='point' else 0
    f=PF(W+ox,H).at(ox,0)
    hair_back(f,s); body(f,s,pose); face(f,s); hair_front(f,s); hat(f,s); arms(f,s,pose)
    c=f.render(rim=s.get('rim','#ffd9a0')); _cache[key]=c; return c.copy()
def portrait(s,pose=None,expr='neutral',blink=False,talk=False):
    pose=pose or s.get('pose','crossed'); c=base(s,pose); ox=32 if pose=='point' else 0
    details(c,s,expr,blink,talk,ox,0)
    if s.get('glints') and s.get('hat')=='tricorn':
        for gx in (52,70): c.put(mline(c.W,c.H,[(gx+ox,13),(gx+ox+4,17)]),'#ffe6a0')
    return c
