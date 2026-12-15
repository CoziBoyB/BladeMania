"""High-res full-body pixel art, 128 x 300, head to toe in the HD portrait style.
fullbody(spec, expr) -> px.C.  Uses the same head as the portraits (head.py), placed 6 px down."""
from head import *
W,H=128,300
HY=13
def M(pts): return [(128-x,y) for x,y in pts]
def fullbody(s,expr='neutral'):
    f=PF(W,H)
    cc=s['coat']; cd=s.get('coatd',shade(cc,0.72)); tr=s.get('trim','#d1a63e'); sh=s.get('shirt','#f2ece0')
    k=s.get('shoulders',1.0); legs=s.get('legs','#2a2a36'); boots=s.get('boots','#2a1c1c'); o=s['outfit']
    hand=s.get('glove',s['sk']); sleeve=s.get('sleeve',cc if o!='apron' else sh); cuff=s.get('cuff',tr)
    K=lambda pts:[(64+(x-64)*k,y) for x,y in pts]
    f.at(0,HY); hair_back(f,s); f.at(0,0)
    # coat tails behind the legs
    if o in ('naval','longcoat'):
        hem=232 if o=='naval' else 262
        f.shape([(32,150),(96,150),(104,hem),(64,hem-12),(24,hem)],cd,band=(10,12))
    if s.get('skirt'):
        sk_=f.shape([(36,166),(92,166),(110,288),(18,288)],cc,band=(14,16)); f.grad(sk_,0.4)
        f.shape([(18,284),(110,284),(110,290),(18,290)],tr,smooth=False,band=(2,2),depth=False)
        for x0 in (44,62,80): f.paint([(x0,176),(x0+(x0-64)*0.4,286)],sk_,1,width=1.2)
        f.shape([(44,286),(60,286),(60,296),(42,296)],boots,band=(3,3)); f.shape([(68,286),(84,286),(86,296),(68,296)],boots,band=(3,3))
    else:
        LG=[(38,170),(63,170),(61,224),(58,272),(42,272),(37,224)]
        l1=f.shape(LG,legs,band=(8,10)); l2=f.shape(M(LG),legs,band=(8,10))
        f.paint([(44,222),(58,226)],l1,1,width=0.8); f.paint(M([(44,222),(58,226)]),l2,1,width=0.8)
        f.paint([(52,180),(50,268)],l1,1,width=0.8); f.paint([(76,180),(78,268)],l2,1,width=0.8)
        b1=f.shape([(40,252),(58,252),(59,282),(64,294),(34,296),(38,280)],boots,band=(5,6)); f.shape(M([(40,252),(58,252),(59,282),(64,294),(34,296),(38,280)]),boots,band=(5,6))
        f.shape([(39,252),(59,252),(59,258),(39,258)],shade(boots,1.4),smooth=False,band=(1,1)); f.shape(M([(39,252),(59,252),(59,258),(39,258)]),shade(boots,1.4),smooth=False,band=(1,1))
    # torso
    base=cc if o!='apron' else sh
    t=f.shape(K([(28,106),(42,98),(64,95),(86,98),(100,106),(101,128),(93,158),(97,176),(31,176),(35,158),(27,128)]),base,band=(12,14)); f.grad(t,0.35)
    n=f.shape([(56,80),(72,80),(73,98),(64,102),(55,98)],shade(s['sk'],0.92)); f.paint([(56,80),(72,80),(70,88),(58,88)],n,2); f.skin(n)
    if o=='naval':
        f.shape([(52,96),(76,96),(74,116),(64,126),(54,116)],sh,band=(4,5))
        f.shape([(46,100),(64,140),(60,176),(36,176),(40,130)],cd,band=(8,9)); f.shape(M([(46,100),(64,140),(60,176),(36,176),(40,130)]),cd,band=(8,9))
        for x0 in (24,82): f.shape([(x0,104),(x0+4,96),(x0+18,95),(x0+23,100),(x0+21,107),(x0+1,108)],tr,band=(4,5))
        for y in (132,146,160): f.ellipse(44,y,48,y+4,tr,band=(1,1)); f.ellipse(80,y,84,y+4,tr,band=(1,1))
        f.shape([(30,166),(98,166),(98,174),(30,174)],'#3a2418',smooth=False,band=(2,2)); f.shape([(60,165),(68,165),(68,175),(60,175)],tr,smooth=False,band=(1,1))
    if o=='suit':
        f.shape([(54,96),(74,96),(70,134),(64,140),(58,134)],sh,band=(3,4))
        f.shape([(61,100),(67,100),(68,106),(67,134),(64,138),(61,134),(60,106)],s.get('tie',tr),band=(3,3))
        f.shape(K([(50,98),(64,142),(60,188),(30,188),(36,130)]),cd,band=(8,9)); f.shape(K(M([(50,98),(64,142),(60,188),(30,188),(36,130)])),cd,band=(8,9))
        f.shape(K([(28,176),(100,176),(100,190),(28,190)]),cc,band=(4,5))
    if o=='jumpsuit':
        f.paint([(64,104),(64,176)],t,2,width=0.9)
        f.shape([(50,92),(78,92),(82,102),(64,110),(46,102)],s.get('scarf','#9a2c34'),band=(4,5)); f.shape([(66,102),(74,100),(80,124),(73,126)],s.get('scarf','#9a2c34'),band=(3,4))
        f.shape([(32,166),(96,166),(96,174),(32,174)],'#5a3a24',smooth=False,band=(2,2)); f.shape([(42,174),(56,174),(56,188),(42,188)],'#5a3a24',smooth=False,band=(2,2))
        for p in ((36,110),(46,170)),((92,110),(82,170)): f.shape([(p[0][0]-2,p[0][1]),(p[0][0]+2,p[0][1]),(p[1][0]+2,p[1][1]),(p[1][0]-2,p[1][1])],'#5a3a24',smooth=False,band=(1,1))
        f.shape([(38,226),(62,226),(62,234),(39,234)],shade(legs,1.15),smooth=False,band=(2,2)); f.shape(M([(38,226),(62,226),(62,234),(39,234)]),shade(legs,1.15),smooth=False,band=(2,2))
    if o=='apron':
        f.shape([(54,96),(74,96),(70,110),(64,114),(58,110)],shade(sh,0.85),band=(3,3))
        ap=f.shape([(38,124),(90,124),(96,236),(32,236)],cc,band=(10,12)); f.grad(ap,0.3)
        f.shape([(38,124),(44,124),(48,98),(42,98)],cc,smooth=False,band=(2,2)); f.shape(M([(38,124),(44,124),(48,98),(42,98)]),cc,smooth=False,band=(2,2))
        f.shape([(48,150),(80,150),(80,172),(48,172)],shade(cc,0.85),smooth=False,band=(3,3))
        for x0 in (47,65):
            f.ellipse(x0,98,x0+16,112,'#3a3a40',band=(3,3)); f.ellipse(x0+3,101,x0+13,109,'#f6b84a',glow=True)
    if o=='longcoat':
        f.shape([(54,96),(74,96),(70,132),(64,138),(58,132)],sh,band=(4,5))
        f.shape([(38,104),(48,76),(56,94),(54,112)],cd,band=(5,6)); f.shape(M([(38,104),(48,76),(56,94),(54,112)]),cd,band=(5,6))
        f.shape([(52,106),(64,140),(60,262),(34,262),(38,150)],cd,band=(9,10)); f.shape(M([(52,106),(64,140),(60,262),(34,262),(38,150)]),cd,band=(9,10))
        f.shape([(60,140),(68,140),(68,176),(60,176)],sh,smooth=False,band=(3,3))
        for side in (lambda p:p, M): f.shape(side([(52,106),(64,140),(60,262),(58,262),(62,140),(50,107)]),tr,smooth=False,band=(1,1),depth=False)
    if o=='gown':
        jb=f.shape([(54,94),(74,94),(80,112),(74,128),(64,136),(54,128),(48,112)],sh,band=(5,6))
        for y in (102,110,118,126): f.paint([(52,y),(64,y+4),(76,y)],jb,1,width=0.9)
        for side in (lambda p:p, M):
            f.shape(side(K([(46,100),(62,138),(56,176),(34,176),(38,128)])),cd,band=(8,9))
            f.shape(side(K([(46,100),(62,138),(60,140),(44,102)])),tr,smooth=False,band=(1,1),depth=False)
        f.shape([(34,164),(94,164),(94,172),(34,172)],tr,smooth=False,band=(2,2))
    # arms (screen-left arm holds the prop)
    A=[(26,106),(40,104),(38,150),(26,150)]; Fa=[(24,146),(38,148),(36,186),(24,184)]
    for side in (lambda p:K(p), lambda p:K(M(p))):
        u=f.shape(side(A),sleeve,band=(6,7)); f.paint(side([(32,112),(30,146)]),u,1,width=1.0)
        f.shape(side(Fa),sleeve,band=(6,7))
        f.shape(side([(22,180),(38,180),(38,188),(22,188)]),cuff,smooth=False,band=(2,2))
    if o=='naval':
        for x0 in (24,82): f.shape(K([(x0,104),(x0+4,96),(x0+18,95),(x0+23,100),(x0+21,107),(x0+1,108)]),tr,band=(4,5))
    p=s.get('prop'); hx=64+(30-64)*k
    if p=='ledger': f.shape([(hx-20,148),(hx+8,144),(hx+12,192),(hx-16,196)],'#6a2a22',smooth=False,band=(6,7)); f.shape([(hx-18,150),(hx+8,146),(hx+8,150),(hx-18,154)],'#d1a63e',smooth=False,band=(1,1),depth=False)
    if p=='pin': f.shape([(hx-4,192),(hx+2,190),(hx-12,108),(hx-18,110)],'#8a5a36',band=(3,3)); f.ellipse(hx-24,92,hx-8,114,'#a5744a',band=(4,4))
    if p=='wrench':
        f.shape([(hx-3,194),(hx+3,194),(hx+2,250),(hx-4,250)],'#9aa2ac',smooth=False,band=(2,2))
        f.shape([(hx-14,246),(hx+12,246),(hx+12,264),(hx+6,264),(hx+6,256),(hx-8,256),(hx-8,264),(hx-14,264)],'#9aa2ac',smooth=False,band=(3,3))
    if p=='pistol': f.shape([(hx-4,192),(hx+4,192),(hx+3,226),(hx-3,226)],'#5a5e6a',smooth=False,band=(2,2)); f.shape([(hx-4,190),(hx+6,190),(hx+6,200),(hx-4,200)],'#3a2a20',smooth=False,band=(2,2))
    if p=='fan':
        fn=f.shape([(hx-3,190),(hx+3,190),(hx+6,150),(hx-6,150)],s.get('fanc','#f4b8c4'),smooth=False,band=(2,2)); f.shape([(hx-4,186),(hx+4,186),(hx+4,192),(hx-4,192)],tr,smooth=False,band=(1,1))
    if p=='cutlass' or s['id']=='charter_commodore_hale':
        f.shape([(hx-3,192),(hx+3,192),(hx-6,262),(hx-12,268),(hx-10,252)],'#dfe6ee',band=(3,3)); f.shape([(hx-10,186),(hx+10,186),(hx+10,193),(hx-10,193)],tr,smooth=False,band=(2,2))
    for side in (lambda p:K(p), lambda p:K(M(p))):
        hd=f.shape(side([(22,186),(38,186),(39,196),(32,202),(22,198)]),hand,band=(3,4))
        if hand==s['sk']: f.skin(hd)
    f.at(0,HY); face(f,s); hair_front(f,s); hat(f,s); f.at(0,0)
    c=f.render(rim=s.get('rim','#ffd9a0'))
    details(c,s,expr,False,False,0,HY)
    return c
