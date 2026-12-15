"""Shared HD head: face, hair, hats and face details, in head coordinates (Hale's portrait frame: face centre x=64,
eyes at y~46-53, chin y~77). Portraits draw it at offset (0,0); full-body figures draw it lower down."""
import os,sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from ss import *
class PF(Fig):
    """Fig with a movable origin so the same head/body code can be placed anywhere."""
    ox=0; oy=0
    def at(s,ox,oy): s.ox,s.oy=ox,oy; return s
    def shape(s,pts,*a,**k): return Fig.shape(s,[(x+s.ox,y+s.oy) for x,y in pts],*a,**k)
    def ellipse(s,x0,y0,x1,y1,*a,**k): return Fig.ellipse(s,x0+s.ox,y0+s.oy,x1+s.ox,y1+s.oy,*a,**k)
    def paint(s,pts,*a,**k): return Fig.paint(s,[(x+s.ox,y+s.oy) for x,y in pts],*a,**k)
def faceshape(kind):
    P=[(45,40),(48,30),(64,25),(80,30),(83,40),(82,56),(77,68),(64,77),(51,68),(46,56)]
    out=[]
    for x,y in P:
        if kind=='narrow': x=64+(x-64)*0.93; y=y+(3 if y>60 else 0)
        if kind=='round':
            if y>45: x=64+(x-64)*1.05
            if y>70: y-=3
        if kind=='wide':
            if y>50: x=64+(x-64)*1.12
            if y>70: y+=1
        if kind=='soft':
            if y>60: x=64+(x-64)*0.94
        out.append((x,y))
    return out
def hair_back(f,s):
    h=s['hair']; st=s['hs']
    if st in ('short','part','messy','swept','pulled'): f.shape([(42,24),(86,24),(88,48),(84,60),(44,60),(40,48)],h)
    if st=='ponytail' or s.get('ponytail'):
        f.shape([(44,32),(84,32),(88,52),(86,66),(42,66),(40,52)],h)
        f.shape([(80,56),(90,62),(98,78),(100,96),(94,92),(86,74),(80,66)],h)
    if st=='long':
        b=f.shape([(38,24),(90,24),(97,60),(100,108),(92,126),(78,114),(50,114),(36,126),(28,108),(31,60)],h,band=(12,14))
    if st=='braid':
        f.shape([(42,24),(86,24),(88,48),(84,60),(44,60),(40,48)],h)
        br=f.shape([(80,58),(90,64),(95,98),(92,134),(85,134),(86,98),(78,72)],h,band=(6,7))
        for y in range(76,134,8): f.paint([(80,y),(94,y+4)],br,2,width=1.0)
        f.shape([(84,132),(94,132),(94,138),(84,138)],s.get('tie','#c9a24a'),band=(2,2))
def face(f,s,shadow_top=True):
    sk=s['sk']
    fc=f.shape(faceshape(s.get('face','std')),sk,band=(3,4),depth=False); f.skin(fc)
    if shadow_top and (s.get('hat') or s['hs'] in ('long','swept','part','messy')): f.paint([(46,32),(82,32),(82,39),(46,39)],fc,1)
    f.paint([(76,40),(83,42),(82,56),(77,68),(70,73),(75,58)],fc,1)
    f.paint([(61,71),(67,71),(66,73),(62,73)],fc,1)
    e1=f.shape([(42,46),(46,45),(46,58),(43,56)],sk,band=(3,3)); e2=f.shape([(86,46),(82,45),(82,58),(85,56)],sk,band=(3,3))
    f.skin(e1); f.skin(e2)
    return fc
def hair_front(f,s):
    h=s['hair']; st=s['hs']; hat=s.get('hat')
    if st=='bald': return
    capped=hat in ('tricorn','aviator','tophat','cap')
    if not capped and st!='buzz':
        cap=f.shape([(42,42),(41,26),(49,13),(64,8),(79,13),(87,26),(86,42),(82,33),(64,28),(46,33)],h)
        f.paint([(48,20),(56,14),(66,12)],cap,3,width=1.6); f.paint([(70,13),(78,17)],cap,3,width=1.0)
    if st=='buzz':
        cap=f.shape([(44,38),(44,26),(51,16),(64,13),(77,16),(84,26),(84,38),(80,31),(64,29),(48,31)],h,band=(3,3))
        return
    if st in ('swept','short','ponytail'):
        f.shape([(42,30),(49,34),(48,48),(45,58),(41,46)],h); f.shape([(86,30),(79,34),(80,48),(83,58),(87,46)],h)
        bang=f.shape([(43,28),(85,28),(85,38),(80,33),(77,43),(72,34),(66,45),(62,34),(57,44),(53,35),(48,42),(44,36)],h,smooth=False)
        f.paint([(52,30),(58,36)],bang,3,width=1.2); f.paint([(68,30),(74,36)],bang,3,width=1.2)
        for x in (50,60,70,79): f.paint([(x,30),(x+2,38)],bang,2,width=0.9)
    if st=='part':
        f.shape([(42,30),(48,34),(47,50),(43,52),(41,42)],h); f.shape([(86,30),(80,34),(81,50),(85,52),(87,42)],h)
        fr=f.shape([(43,31),(54,22),(70,20),(84,26),(87,34),(82,31),(72,30),(62,33),(54,39),(48,46),(44,44)],h)
        f.paint([(52,27),(62,23),(74,23)],fr,3,width=1.4); f.paint([(50,38),(58,31),(68,29)],fr,2,width=0.8)
        f.paint([(46,24),(52,16),(60,12)],cap,1,width=0.9); f.paint([(78,14),(84,22)],cap,1,width=0.9)
    if st=='messy':
        for t in ([(42,30),(34,24),(44,24)],[(86,30),(95,23),(84,24)],[(58,12),(60,2),(66,10)]): f.shape(t,h,smooth=False,band=(2,2))
        f.shape([(42,30),(49,34),(48,48),(44,56),(41,44)],h); f.shape([(86,30),(79,34),(80,48),(84,56),(87,44)],h)
        bang=f.shape([(43,27),(85,27),(86,40),(81,34),(79,44),(73,33),(69,44),(64,33),(58,45),(55,34),(49,44),(46,35),(43,40)],h,smooth=False)
        f.paint([(50,29),(70,29)],bang,3,width=1.2)
    if st=='long':
        f.shape([(44,26),(52,34),(49,60),(47,86),(42,100),(37,76),(39,44)],h,band=(6,7))
        f.shape([(84,26),(76,34),(79,60),(81,86),(86,100),(91,76),(89,44)],h,band=(6,7))
        fr=f.shape([(43,28),(63,21),(65,21),(85,28),(87,46),(81,42),(73,31),(65,26),(63,26),(55,31),(47,42),(41,46)],h,band=(3,3))
        f.paint([(50,30),(60,24)],fr,3,width=1.2); f.paint([(68,24),(78,30)],fr,3,width=1.2); f.paint([(64,21),(64,26)],fr,2,width=0.8)
    if st in ('pulled','braid'):
        f.shape([(42,34),(46,30),(47,44),(43,46)],h,band=(2,2)); f.shape([(86,34),(82,30),(81,44),(85,46)],h,band=(2,2))
        if s.get('headband'): f.shape([(41,28),(87,28),(87,33),(41,33)],s['headband'],smooth=False,band=(2,2))
def hat(f,s):
    t=s.get('hat'); c=s.get('hatc','#23222e'); tr=s.get('hat2','#d1a63e')
    if t=='tricorn':
        f.shape([(44,10),(52,3),(76,3),(84,10),(86,27),(42,27)],c)
        f.shape([(14,31),(26,17),(44,23),(84,23),(102,17),(114,31),(98,35),(64,31),(30,35)],c,smooth=False,band=(6,6))
        f.shape([(16,32),(30,35),(64,31),(98,35),(112,32),(98,37),(64,33),(30,37)],tr,smooth=False,band=(2,2),depth=False)
        f.shape([(42,12),(86,12),(86,18),(42,18)],'#7c4a2c',smooth=False,band=(2,2),depth=False)
        f.ellipse(48,9,60,21,'#8a6a2a'); f.ellipse(66,9,78,21,'#8a6a2a')
        f.ellipse(50,11,58,19,'#f6b84a',glow=True); f.ellipse(68,11,76,19,'#f6b84a',glow=True)
        f.shape([(78,5),(84,3),(88,10),(82,12)],'#9a2f30',band=(2,2))
    if t=='aviator':
        cp=f.shape([(41,40),(41,22),(50,10),(64,6),(78,10),(87,22),(87,40),(83,31),(64,26),(45,31)],c,band=(6,7))
        f.paint([(48,16),(60,9)],cp,3,width=1.4)
        f.shape([(41,34),(46,35),(46,56),(42,57),(40,46)],c,band=(3,3)); f.shape([(87,34),(82,35),(82,56),(86,57),(88,46)],c,band=(3,3))
        f.shape([(41,24),(87,24),(87,29),(41,29)],'#3a2a20',smooth=False,band=(2,2))
        f.ellipse(45,16,62,32,'#6a5a48',band=(4,4)); f.ellipse(66,16,83,32,'#6a5a48',band=(4,4))
        f.ellipse(48,19,59,29,tr,glow=True); f.ellipse(69,19,80,29,tr,glow=True)
    if t=='tophat':
        f.shape([(46,24),(46,-6),(82,-6),(82,24)],c,smooth=False,band=(6,7)); f.shape([(46,16),(82,16),(82,22),(46,22)],tr,smooth=False,band=(2,2))
        f.shape([(28,28),(40,22),(88,22),(100,28),(86,31),(42,31)],c,band=(3,3))
    if t=='cap':
        f.shape([(42,30),(44,18),(54,9),(74,9),(84,18),(86,30)],c,band=(5,6)); f.shape([(30,32),(40,26),(70,26),(68,33)],shade(c,0.8),band=(2,2))
def details(c,s,expr='neutral',blink=False,talk=False,ox=0,oy=0):
    """Eyes, brows, nose, mouth and small marks, drawn as pixels on the rendered canvas."""
    W,H=c.W,c.H; D='#22141a'; IR=s.get('iris','#4a6e96'); IRD=shade(IR,0.62); IRL=light(IR,0.4)
    def L(pts,col,w=1): c.put(mline(W,H,[(x+ox,y+oy) for x,y in pts],w),col)
    def R(x0,y0,x1,y1,col): c.put(mrect(W,H,x0+ox,y0+oy,x1+ox,y1+oy),col)
    def P(x,y,col): c.px(x+ox,y+oy,col)
    def E(x0,y0,x1,y1,col): c.put(mell(W,H,x0+ox,y0+oy,x1+ox,y1+oy),col)
    bc=s.get('brow',shade(s['hair'],0.85) if s['hs']!='bald' else shade(s['sk'],0.6))
    lid=mix(s['sk'],'#7a3a3a',0.3); eye=s.get('eyes','normal')
    top0={'angry':47,'shocked':44,'smile':47}.get(expr,46)
    if eye=='half' and expr!='shocked': top0+=2
    for ex,flip in ((49,False),(67,True)):
        if blink or (expr=='smile' and eye=='closedsmile'):
            L([(ex,51),(ex+11,51)],D,2); L([(ex+1,53),(ex+10,53)],lid); continue
        top=top0
        if expr=='smile':
            L([(ex,top),(ex+11,top)],D,2); 
        else: L([(ex,top),(ex+11,top)],D,2)
        if flip: L([(ex+11,top),(ex+13,top-2)],D); P(ex+12,top+1,D)
        else: L([(ex,top),(ex-2,top-2)],D); P(ex-1,top+1,D)
        if s.get('lashes'):
            if flip: P(ex+13,top-3,D); P(ex+12,top-1,D)
            else: P(ex-2,top-3,D); P(ex-1,top-1,D)
        bot=top+7 if expr!='shocked' else top+9
        if expr=='smile': bot=top+5
        wh=s.get('white','#f6f0ea')
        for y in range(top+2,bot):
            edge=(y==top+2 or y==bot-1)
            L([(ex+(2 if edge else 1),y),(ex+(9 if edge else 10),y)],wh)
        L([(ex+2,top+2),(ex+9,top+2)],mix(wh,'#8a7a9a',0.25))
        ix=ex+3 if expr!='shocked' else ex+4; iw=5 if expr!='shocked' else 3
        ib=min(bot-1,top+6)
        R(ix,top+1,ix+iw,ib,IR); R(ix,top+1,ix+iw,top+2,IRD); R(ix+1,ib-1,ix+iw-1,ib,IRL)
        if expr=='shocked': R(ix+1,top+3,ix+2,top+4,'#0c121c'); P(ix,top+2,'#ffffff')
        else: R(ix+2,top+3,ix+3,top+4,'#0c121c'); P(ix+1,top+2,'#ffffff'); P(ix+2,top+2,'#ffffff'); P(ix+4,ib,'#e8f4ff')
        if expr=='smile': L([(ex+1,bot),(ex+10,bot)],lid); L([(ex+2,bot-1),(ex+9,bot-1)],mix(s['sk'],'#ffffff',0.15))
        else: L([(ex+2,bot),(ex+9,bot)],lid); P(ex+1,bot,shade(lid,0.85))
    # brows
    BR={'neutral':([(48,42),(60,43)],[(68,43),(80,41)]),'smile':([(48,41),(60,41)],[(68,41),(80,41)]),
        'angry':([(48,42),(60,46)],[(68,46),(80,42)]),'shocked':([(48,38),(60,38)],[(68,38),(80,38)]),
        'nervous':([(48,43),(60,39)],[(68,39),(80,43)]),'intense':([(48,43),(60,46)],[(68,46),(80,43)])}
    a,b=BR.get(expr,BR['neutral'])
    if s.get('brows',True): L(a,bc,2); L(b,bc,2)
    # nose
    L([(64,54),(66,61)],mix(s['sk'],'#8a4a3a',0.3)); P(63,62,mix(s['sk'],'#6a3a2a',0.35)); P(66,62,light(s['sk'],0.1))
    # mouth
    lip=mix(s['sk'],'#6a2030',0.55); inner='#5a2026'
    m=expr
    if talk or m in ('shocked','intense'):
        if m=='shocked': E(60,63,68,72,inner); E(62,68,66,72,'#b4464a')
        elif m=='angry' or m=='intense': E(57,64,71,71,inner); R(59,64,69,65,'#f4f0ea'); E(61,68,67,71,'#b4464a')
        else: E(58,64,70,71,inner); R(60,64,68,65,'#f4f0ea'); E(61,68,67,71,'#b4464a')
    elif m=='smile': L([(57,64),(60,67),(68,67),(71,64)],lip); L([(60,68),(68,68)],light(lip,0.3))
    elif m=='angry': L([(57,67),(71,67)],lip); P(56,68,lip); P(72,68,lip)
    elif m=='nervous': L([(57,67),(60,66),(63,67),(66,66),(69,67),(71,66)],lip)
    elif s.get('mouth')=='smirk': L([(58,67),(67,66)],lip); L([(67,66),(71,63)],lip)
    else: L([(58,67),(67,66)],lip); P(68,65,lip); L([(60,68),(66,68)],mix(s['sk'],'#d9906c',0.5))
    X=set(s.get('x',()))
    if expr=='nervous' or 'sweat' in X:
        for p in ((86,38),(86,39),(85,40),(86,40),(87,40),(85,41),(86,41),(87,41),(86,42)): P(*p,'#9fd8ff')
        P(85,40,'#ffffff')
    if 'scar' in X: L([(78,52),(79,60)],'#b4625a'); P(77,56,'#b4625a')
    if 'stubble' in X:
        rnd=random.Random(3)
        for i in range(60):
            x=rnd.randint(50,78); y=rnd.randint(64,76)
            if (x+y)%2==0 and c.a[y+oy,x+ox,3]: P(x,y,mix(hexs(*c.a[y+oy,x+ox,:3]),'#4a3020',0.22))
    if 'freckles' in X:
        for p in ((52,58),(55,59),(53,61),(75,58),(72,59),(74,61)): P(*p,mix(s['sk'],'#8a4a2a',0.4))
    if 'blush' in X or expr=='smile':
        for x in (50,52,76,78): L([(x,60),(x+1,59)],mix(s['sk'],'#e05a6a',0.35))
    if 'glasses' in X:
        for ex in (46,65):
            L([(ex,43),(ex+17,43)],'#2a2a34'); L([(ex,56),(ex+17,56)],'#2a2a34'); L([(ex,43),(ex,56)],'#2a2a34'); L([(ex+17,43),(ex+17,56)],'#2a2a34')
            L([(ex+3,45),(ex+6,45)],'#ffffff')
        L([(63,48),(65,48)],'#2a2a34')
    if 'earrings' in X:
        for x in (42,85): E(x-1,58,x+2,62,'#d1a63e'); P(x,59,'#fff4c0')
    if 'tattoo' in X:
        for y in range(80,92,3): L([(55,y),(59,y+2)],'#2a3a5a')
    if 'grease' in X: L([(74,62),(79,60)],'#4a3a30',2); P(76,59,'#4a3a30')
