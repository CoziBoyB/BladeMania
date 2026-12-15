"""Chibi builder for The Drowned Dominion (style: chibi_v4).

ch(**spec) returns a px.C canvas of 52 x 58 pixels. The figure is drawn in LOCAL coordinates (about 44 x 50,
centre x=22); the canvas adds 4 px of room left/right and 6 px on top for hats and props (dx=4, dy=6).

How it draws: every part is a smooth polygon drawn at 4x (ss.Fig), cel-shaded with light from the top-left,
downsampled, then crisp.Crisp adds darker lines between parts and one dark outline ring around the whole figure.
Pixel details (eyes, mouth, buttons, glints) are placed by hand after rendering, in local coordinates via c.px().

Options (all optional):
  sk, hair, coat, trim, shirt, pants, boot, glove   colours (hex)
  hs        hair style: short | long | ponytail | braid | bun | spiky | curly | bald | none
  hat       None | tricorn | aviator | bandana | helmet | hood | veil | mitre | tophat | cap | scarf | circlet | mask | dive
  hatc,hat2 hat colour and its trim/band colour (for mask/dive, hat2 is the visor glow)
  outfit    coat | longcoat | suit | robe | armor | apron | vest | jumpsuit
  eyes      normal | wide | half | glow | hurt | ko      iris = iris colour
  mouth     smile | open | smirk | sneer | flat         blush = True/False
  weapon    cutlass | pin | wrench | knife | staff | trident | spear | ledger | umbrella | parasol | pistol | lantern |
            cane | fish | flask | baton | bell | brolly   (held in the screen-left hand)
  x         extras: epaulettes brows furrow scar stubble beard moustache monocle glasses eyepatch earring freckles
            veins gills barnacles wrinkles pipe sweat respirator halo
  cape      colour of a cape behind the body          face=False hides the face (masks, helmets)
To add a new hat/prop: copy a similar block, keep shapes inside x -4..48, y -6..50 (local), test with build_chibis.py.
"""
from crisp import *
W,H=44,50
GOLD='#e2b23a'; D='#1a1020'
def ch(sk='#efc09a',hair='#4a2e24',hs='short',hat=None,hatc='#2a2838',hat2=GOLD,coat='#2e4078',trim=GOLD,shirt='#f2ece0',pants='#2a2a36',boot='#2a1c1c',glove=None,
       outfit='coat',eyes='normal',iris='#3f7fd0',mouth='smile',blush=True,weapon=None,x=(),cape=None,face=True):
    if hat in ('mask','dive') and eyes in ('hurt','ko'):
        hat2={'hurt':'#ff7a7a','ko':'#3a4652'}[eyes]   # masked faces show pain through the visor colour
    f=Crisp(W+8,H+8); f.dy=6; f.dx=4; glove=glove or sk
    # ---- back layers
    if cape: f.shape([(13,33),(31,33),(35,46),(28,44),(22,47),(15,44),(9,46)],cape,band=(6,7))
    if hs=='long': f.shape([(9,14),(35,14),(36,36),(31,38),(22,36),(13,38),(8,36)],hair,band=(6,7))
    if hs=='ponytail': f.shape([(30,12),(38,14),(40,24),(37,32),(34,26),(32,18)],hair,band=(5,6))
    if hs=='braid':
        f.shape([(31,20),(36,22),(37,30),(36,40),(33,40),(33,30)],hair,band=(4,5))
    if hs=='bun': f.ellipse(16,0,28,9,hair,band=(5,5))
    if 'veil' in x or hat in ('veil','hood'):
        vc=hatc
        f.shape([(8,12),(14,4),(22,2),(30,4),(36,12),(37,30),(34,38),(10,38),(7,30)],vc,band=(7,8))
    # ---- legs / boots
    if outfit=='robe':
        f.shape([(14,31),(30,31),(33,47),(11,47)],coat,band=(7,8)); f.grad
        f.shape([(15,46),(20,46),(20,49),(14,49)],boot,band=(3,3)); f.shape([(24,46),(29,46),(30,49),(24,49)],boot,band=(3,3))
    else:
        for L in ([(16,41),(21,41),(21,46),(16,46)],[(23,41),(28,41),(28,46),(23,46)]): f.shape(L,pants,smooth=False,band=(4,5))
        f.shape([(15,45),(21,45),(21,49),(13,49),(13,47)],boot,band=(3,4)); f.shape([(23,45),(29,45),(31,47),(31,49),(23,49)],boot,band=(3,4))
        if outfit in ('coat','longcoat'):
            f.shape([(13,32),(31,32),(33,44),(31,46),(25,42),(19,42),(13,46),(11,44)],coat,band=(7,8))
        elif outfit=='armor':
            f.shape([(13,32),(31,32),(32,42),(12,42)],'#a7b0bb',band=(6,7))
            f.shape([(17,33),(27,33),(26,43),(22,46),(18,43)],trim,band=(5,6))
        else:
            f.shape([(14,32),(30,32),(31,42),(13,42)],coat,band=(6,7))
    # ---- torso details
    if outfit in ('coat','longcoat','suit'):
        f.shape([(18,32),(26,32),(24,38),(22,40),(20,38)],shirt,smooth=False,band=(3,3))
        f.shape([(13,32),(18,32),(21,40),(15,42)],coat,smooth=False,band=(4,5))
        f.shape([(31,32),(26,32),(23,40),(29,42)],coat,smooth=False,band=(4,5))
    if outfit=='apron': f.shape([(16,33),(28,33),(29,44),(15,44)],shirt,band=(4,5))
    if outfit=='vest': f.shape([(18,32),(26,32),(26,41),(18,41)],shirt,band=(4,5)); f.shape([(14,32),(19,32),(19,41),(14,41)],coat,band=(3,4)); f.shape([(25,32),(30,32),(30,41),(25,41)],coat,band=(3,4))
    if outfit not in ('robe','armor'): f.shape([(13,40),(31,40),(31,42),(13,42)],trim if outfit!='apron' else '#5a3a24',smooth=False,band=(2,2))
    if 'epaulettes' in x:
        f.ellipse(9,30,17,36,trim,band=(4,5)); f.ellipse(27,30,35,36,trim,band=(4,5))
    # ---- arms
    sl=coat if outfit not in ('armor',) else '#a7b0bb'
    if outfit=='apron' or outfit=='vest': sl=shirt
    if not weapon: f.shape([(15,32),(11,35),(10,40),(14,40),(16,36)],sl,band=(4,5))
    f.shape([(29,32),(33,35),(34,40),(30,40),(28,36)],sl,band=(4,5))
    # ---- weapon (in screen-left hand, arm held out)
    wp=weapon
    BL='#dfe6ee'
    if wp=='staff':
        f.shape([(4,48),(7,48),(7,10),(4,10)],GOLD,smooth=False,band=(2,2)); f.ellipse(0,3,11,13,trim,band=(4,5)); f.ellipse(3,6,8,10,'#fff2c8',glow=True)
    if wp=='trident':
        f.shape([(4,48),(7,48),(7,12),(4,12)],'#5a6a6a',smooth=False,band=(2,2))
        for px_ in (0,4,8): f.shape([(px_,4),(px_+3,4),(px_+3,12),(px_,12)],'#c9e6e0',smooth=False,band=(2,2))
        f.shape([(0,11),(11,11),(11,14),(0,14)],'#c9e6e0',smooth=False,band=(1,1))
    if wp=='spear':
        f.shape([(4,48),(7,48),(7,11),(4,11)],'#7a5232',smooth=False,band=(2,2)); f.shape([(5,0),(10,8),(5,13),(1,8)],BL,smooth=False,band=(3,3))
    if wp=='cutlass':
        f.shape([(4,34),(8,34),(5,22),(2,13),(0,12),(1,20)],BL,band=(3,3)); f.shape([(0,33),(11,33),(11,36),(0,36)],GOLD,smooth=False,band=(2,2))
    if wp=='pin':
        f.shape([(4,40),(8,40),(7,20),(3,20)],'#8a5a36',smooth=False,band=(3,3)); f.ellipse(1,14,9,22,'#a5744a',band=(3,3))
    if wp=='wrench':
        f.shape([(4,40),(7,40),(7,22),(4,22)],'#9aa2ac',smooth=False,band=(2,2)); f.shape([(0,13),(4,13),(4,17),(7,17),(7,13),(11,13),(11,19),(8,23),(3,23),(0,19)],'#9aa2ac',smooth=False,band=(3,3))
    if wp=='knife': f.shape([(4,34),(7,34),(4,23),(2,24)],BL,smooth=False,band=(2,2))
    if wp=='umbrella':
        f.shape([(5,46),(7,46),(7,40),(5,40)],'#2a2a34',smooth=False,band=(1,1))
        f.shape([(6,8),(10,26),(9,40),(3,40),(2,26)],'#eef2f5',smooth=False,band=(3,3))
        f.shape([(5,8),(5,3),(8,1),(11,3),(11,6),(9,6),(9,4),(7,4),(7,8)],GOLD,smooth=False,band=(1,1))
    if wp=='parasol':
        f.shape([(5,35),(7,35),(6,10),(4,10)],GOLD,smooth=False,band=(1,1))

    if wp=='pistol':
        f.shape([(-3,31),(9,31),(9,35),(7,35),(7,39),(3,39),(3,35),(-3,35)],'#3a3a44',smooth=False,band=(2,2))
        f.shape([(-3,31),(3,31),(3,33),(-3,33)],'#8a929a',smooth=False,band=(1,1))
    if wp=='lantern':
        f.shape([(1,39),(11,39),(11,48),(1,48)],'#3a3a44',smooth=False,band=(2,2)); f.ellipse(3,40,9,47,'#ffd36a',glow=True)
        f.shape([(5,36),(7,36),(7,39),(5,39)],'#3a3a44',smooth=False,band=(1,1))
    if wp=='ledger': f.shape([(-2,33),(9,33),(9,45),(-2,45)],'#6a2a22',smooth=False,band=(3,4)); f.shape([(-1,34),(8,34),(8,36),(-1,36)],GOLD,smooth=False,band=(1,1))
    if wp=='cane':
        f.shape([(4,48),(7,48),(7,20),(4,20)],'#7a5232',smooth=False,band=(2,2)); f.shape([(1,16),(8,16),(8,21),(1,21)],'#7a5232',band=(2,2))
    if wp=='fish':
        f.shape([(0,30),(5,25),(10,26),(12,30),(10,34),(5,35)],'#8fb4c4',band=(3,4)); f.shape([(0,30),(-3,26),(-3,34)],'#6a8a9a',smooth=False,band=(1,1))
    if wp=='flask':
        f.shape([(3,24),(7,24),(7,28),(11,36),(11,40),(-1,40),(-1,36),(3,28)],'#d8eef4',smooth=False,band=(2,2)); f.shape([(0,34),(10,34),(10,39),(0,39)],'#7ef06a',glow=True,smooth=False)
    if wp=='baton': f.shape([(4,40),(7,40),(7,20),(4,20)],'#2a2a34',smooth=False,band=(2,2)); f.shape([(3,30),(8,30),(8,32),(3,32)],'#8a929a',smooth=False,band=(1,1))
    if wp=='bell':
        f.shape([(4,40),(7,40),(7,22),(4,22)],'#6a4a2a',smooth=False,band=(2,2)); f.shape([(1,23),(2,15),(5,12),(8,15),(9,23),(11,25),(-1,25)],GOLD,band=(3,3))
    if wp=='brolly':
        f.shape([(5,35),(7,35),(7,4),(5,4)],'#2a2a34',smooth=False,band=(1,1))
    if wp:
        f.shape([(15,32),(10,33),(7,34),(7,38),(12,37),(16,36)],sl,band=(4,5))
        f.ellipse(3,32,10,38,glove,band=(3,3))
    else: f.ellipse(9,37,15,42,glove,band=(3,3))
    f.ellipse(29,37,35,42,glove,band=(3,3))
    # ---- head
    if face and hs=='bald': d_=f.ellipse(11,5,33,30,sk,band=(6,7)); f.skin(d_); f.paint([(15,9),(19,7)],d_,3,width=1.4)
    if face:
        fc=f.shape([(12,14),(32,14),(33,23),(31,29),(26,32),(18,32),(13,29),(11,23)],sk,band=(6,7),depth=False); f.skin(fc)
    # ---- hair cap
    if hs not in ('bald','none') and hat not in ('mask','dive'):
        hc=f.shape([(9,22),(9,11),(14,5),(22,3),(30,5),(35,11),(35,22),(33,19),(32,14),(22,12),(12,14),(11,19)],hair,band=(6,7))
        if hs=='curly':
            for cx_,cy_ in ((10,10),(15,5),(22,3),(29,5),(34,10),(9,17),(35,17)): f.ellipse(cx_-4,cy_-4,cx_+4,cy_+4,hair,band=(3,3))
        if hs=='short' and hat is None:
            f.shape([(19,5),(23,-1),(26,5)],hair,smooth=False,band=(2,2))
        if hs=='spiky': f.shape([(9,10),(4,6),(10,6),(12,1),(17,4),(22,-1),(27,4),(32,1),(34,6),(40,6),(35,11)],hair,smooth=False,band=(5,6))
        bg=f.shape([(11,13),(33,13),(34,20),(31,16),(29,20),(26,16),(23,20),(20,16),(17,20),(14,16),(11,20)],hair,smooth=False,band=(3,3))
        f.paint([(12,9),(16,6),(22,5)],hc,3,width=1.3); f.paint([(15,15),(17,13)],bg,3,width=1); f.paint([(24,14),(26,13)],bg,3,width=1)
        if hs in ('long','braid'):
            f.shape([(9,16),(13,16),(13,30),(10,34),(8,30)],hair,band=(4,4)); f.shape([(35,16),(31,16),(31,30),(34,34),(36,30)],hair,band=(4,4))
    if hs=='bald' and face:
        f.paint([(14,16),(30,16)],fc,0,width=1)
    # ---- hats
    if weapon=='parasol':
        f.shape([(-2,15),(-1,6),(4,0),(11,0),(15,5),(16,12),(12,10),(8,13),(3,10),(0,13)],'#f4b8c4',band=(4,5)); f.shape([(4,-2),(6,-2),(6,1),(4,1)],GOLD,smooth=False,band=(1,1))
    if hat=='scarf':
        f.shape([(8,22),(8,11),(13,4),(22,2),(31,4),(36,11),(36,22),(33,16),(22,13),(11,16)],hatc,band=(6,7))
        f.shape([(33,14),(39,18),(38,28),(34,24)],hatc,band=(3,3))
        f.shape([(9,14),(35,14),(35,16),(9,16)],hat2,smooth=False,band=(1,1))
    if hat=='circlet':
        f.shape([(11,12),(33,12),(33,14),(11,14)],GOLD,smooth=False,band=(1,1)); f.ellipse(20,10,24,15,'#9fe6ff',glow=True)
    if hat=='tricorn':
        f.shape([(12,9),(16,3),(28,3),(32,9)],hatc,band=(5,6))
        f.shape([(2,13),(8,6),(16,9),(28,9),(36,6),(42,13),(32,14),(22,11),(12,14)],hatc,smooth=False,band=(3,3))
    if hat=='aviator':
        f.shape([(9,16),(10,8),(16,3),(28,3),(34,8),(35,16),(33,14),(22,12),(11,14)],hatc,band=(5,6))
        f.shape([(8,15),(12,16),(12,26),(8,24)],hatc,band=(3,3)); f.shape([(36,15),(32,16),(32,26),(36,24)],hatc,band=(3,3))
        f.ellipse(13,5,21,12,'#5a4a3a',band=(3,3)); f.ellipse(23,5,31,12,'#5a4a3a',band=(3,3))
        f.ellipse(14,6,20,11,'#ffb84a',glow=True); f.ellipse(24,6,30,11,'#ffb84a',glow=True)
    if hat=='bandana':
        f.shape([(9,15),(11,7),(17,3),(27,3),(33,7),(35,15),(22,12)],hatc,band=(5,6)); f.shape([(34,10),(41,11),(40,19),(36,15)],hatc,band=(3,3))
    if hat=='helmet':
        f.shape([(8,24),(8,11),(13,4),(22,2),(31,4),(36,11),(36,24),(32,24),(32,15),(12,15),(12,24)],hatc,band=(6,7))
        f.shape([(21,2),(23,2),(23,22),(21,22)],hat2,smooth=False,band=(1,1))
    if hat=='hood':
        f.shape([(8,24),(8,12),(13,4),(22,1),(31,4),(36,12),(36,24),(33,18),(30,14),(22,12),(14,14),(11,18)],hatc,band=(6,7))
        pass
    if hat=='veil':
        f.shape([(9,22),(9,12),(14,5),(22,3),(30,5),(35,12),(35,22),(32,15),(22,13),(12,15)],hatc,band=(6,7))
        f.shape([(10,13),(34,13),(34,15),(10,15)],hat2,smooth=False,band=(1,1))
    if hat=='mitre':
        f.shape([(13,14),(13,3),(22,-3),(31,3),(31,14)],hatc,smooth=False,band=(6,7))
        f.shape([(21,-2),(23,-2),(23,14),(21,14)],hat2,smooth=False,band=(1,1)); f.shape([(13,11),(31,11),(31,14),(13,14)],hat2,smooth=False,band=(1,1))
    if hat=='tophat':
        f.shape([(14,11),(14,-1),(30,-1),(30,11)],hatc,smooth=False,band=(5,6)); f.shape([(14,8),(30,8),(30,10),(14,10)],hat2,smooth=False,band=(1,1))
        f.shape([(8,13),(10,10),(34,10),(36,13),(30,14),(14,14)],hatc,band=(3,3))
    if hat=='cap':
        f.shape([(9,14),(11,7),(17,3),(27,3),(33,7),(35,14)],hatc,band=(5,6)); f.shape([(6,15),(10,12),(26,12),(24,15)],shade(hatc,0.8),band=(2,2))
        f.shape([(18,6),(22,6),(22,9),(18,9)],hat2,smooth=False,band=(1,1))
    if hat=='mask':
        f.shape([(9,30),(9,12),(14,4),(22,2),(30,4),(35,12),(35,30),(30,34),(14,34)],hatc,band=(7,8))
        f.shape([(12,17),(32,17),(31,25),(13,25)],'#1c2a3a',band=(2,2))
        f.shape([(14,19),(30,19),(30,21),(14,21)],hat2,glow=True,smooth=False)
        f.shape([(21,1),(23,1),(23,16),(21,16)],GOLD,smooth=False,band=(1,1))
    if hat=='dive':
        f.ellipse(7,2,37,33,hatc,band=(8,9))
        f.ellipse(13,10,31,27,'#2a4a5a',band=(4,5)); f.ellipse(14,11,30,26,'#123040',band=(3,3))
        for bx_,by_ in ((8,16),(34,16),(21,2),(21,29)): f.ellipse(bx_,by_,bx_+3,by_+3,light(hatc,0.25),band=(1,1))
    if weapon=='brolly':
        f.shape([(-3,8),(0,0),(9,-4),(20,-4),(30,0),(33,8),(26,6),(20,9),(14,6),(8,9),(2,6)],'#3a4a5a',band=(4,5))
        f.shape([(13,-4),(15,-4),(15,8),(13,8)],'#4a5a6a',smooth=False,band=(1,1),depth=False)
    c=Off(f.render(),6,4)
    # ---- face pixels
    if face and hat not in ('mask','dive'):
        ey=20
        for ex,side in ((15,-1),(27,1)):
            if eyes=='hurt':
                pts=[(14,20),(15,21),(16,21),(17,22),(16,23),(15,23),(14,24)] if side<0 else [(30,20),(29,21),(28,21),(27,22),(28,23),(29,23),(30,24)]
                for p_ in pts: c.px(*p_,D)
                continue
            if eyes=='ko':
                for dx_,dy_ in ((0,1),(2,1),(1,2),(0,3),(2,3)): c.px(ex+dx_,ey+dy_,D)
                continue
            if eyes=='glow':
                for yy in range(ey,ey+3):
                    for xx in range(ex,ex+3): c.px(xx,yy,iris)
                c.px(ex+1,ey+1,'#ffffff'); continue
            for xx in range(ex-(1 if side<0 else 0),ex+3+(1 if side>0 else 0)): c.px(xx,ey,D)
            if eyes=='half':
                for xx in range(ex,ex+3): c.px(xx,ey+1,D); c.px(xx,ey+2,iris)
                c.px(ex+1,ey+2,D); c.px(ex+(2 if side<0 else 0),ey+1,'#ffffff' if False else D)
                continue
            for xx in range(ex,ex+3):
                for yy in range(ey+1,ey+4): c.px(xx,yy,iris)
            for yy in range(ey+1,ey+3): c.px(ex+1,yy,D)
            c.px(ex+(0 if side<0 else 2),ey+1,'#ffffff'); c.px(ex+(0 if side<0 else 2),ey+3,light(iris,0.35))
            if eyes=='wide': c.px(ex+1,ey+3,light(iris,0.35))
        if 'brows' in x or 'furrow' in x:
            c.px(15,18,D); c.px(16,18,D); c.px(17,19,D) if 'furrow' in x else c.px(17,18,D)
            c.px(29,18,D); c.px(28,18,D); c.px(27,19,D) if 'furrow' in x else c.px(27,18,D)
        mc='#7a2a34'
        if mouth=='smile': c.px(21,27,mc); c.px(22,28,mc); c.px(23,27,mc)
        elif mouth=='open': c.px(21,27,mc); c.px(22,27,mc); c.px(21,28,'#c04050'); c.px(22,28,'#c04050')
        elif mouth=='smirk': c.px(22,27,mc); c.px(23,27,mc); c.px(24,26,mc)
        elif mouth=='sneer': c.px(20,27,mc); c.px(21,28,mc); c.px(22,28,mc); c.px(23,28,mc); c.px(24,27,mc)
        else: c.px(21,27,mc); c.px(22,27,mc)
        if blush: c.px(13,25,'#f08a8a'); c.px(14,25,'#f08a8a'); c.px(30,25,'#f08a8a'); c.px(31,25,'#f08a8a')
    X=set(x)
    if 'eyepatch' in X:
        for xx in range(26,31):
            for yy in range(20,24): c.px(xx,yy,'#1c1418')
        for i_ in range(0,10): c.px(25+i_,19-i_//2 if i_<4 else 17,'#1c1418')
    if 'monocle' in X:
        for xx,yy in ((26,19),(27,19),(28,19),(29,19),(30,20),(30,21),(30,22),(30,23),(25,20),(25,21),(25,22),(25,23),(26,24),(27,24),(28,24),(29,24)): c.px(xx,yy,GOLD)
        c.px(30,25,GOLD); c.px(31,26,GOLD); c.px(31,27,GOLD)
    if 'glasses' in X:
        for ex in (14,26):
            for xx in range(ex,ex+5): c.px(xx,19,'#2a2a34'); c.px(xx,24,'#2a2a34')
            for yy in range(19,25): c.px(ex,yy,'#2a2a34'); c.px(ex+4,yy,'#2a2a34')
        c.px(19,21,'#2a2a34'); c.px(20,21,'#2a2a34'); c.px(23,21,'#2a2a34'); c.px(24,21,'#2a2a34'); c.px(25,21,'#2a2a34')
    if 'moustache' in X:
        for xx in range(18,27): c.px(xx,26,'#6a5a4a')
        c.px(17,27,'#6a5a4a'); c.px(27,27,'#6a5a4a')
    if 'beard' in X:
        for yy in range(26,33):
            for xx in range(15+max(0,yy-29),30-max(0,yy-29)): c.px(xx,yy,'#a89a88' if (xx+yy)%5 else '#8a7c6a')
        c.px(21,27,'#5a3a30'); c.px(22,27,'#5a3a30')
    if 'stubble' in X:
        for xx in range(16,29,2): c.px(xx,29,mix(sk,'#2a1e16',0.35)); c.px(xx+1,30,mix(sk,'#2a1e16',0.35))
    if 'scar' in X: c.px(29,17,'#b85a5a'); c.px(30,18,'#b85a5a'); c.px(30,19,'#b85a5a'); c.px(31,20,'#b85a5a')
    if 'freckles' in X: c.px(14,24,'#c07a5a'); c.px(16,25,'#c07a5a'); c.px(28,25,'#c07a5a'); c.px(30,24,'#c07a5a')
    if 'veins' in X:
        for p_ in ((12,26),(13,27),(13,28),(14,29),(32,22),(31,24),(31,25)): c.px(*p_,'#7ef0e6')
    if 'gills' in X:
        for yy in (24,26,28): c.px(12,yy,'#3a6a66'); c.px(32,yy,'#3a6a66')
    if 'earring' in X: c.px(11,27,GOLD); c.px(11,28,'#fff2a8')
    if 'respirator' in X:
        for xx in range(16,29):
            for yy in range(25,31): c.px(xx,yy,'#4a5560' if (yy!=25) else '#2a323a')
        for xx in (18,21,24,27): c.px(xx,27,'#9fd8ff'); c.px(xx-1,28,'#1a1e24')
    if 'pipe' in X:
        for p_ in ((24,28),(25,28),(26,28),(27,29)): c.px(*p_,'#5a3a24')
        c.px(27,27,'#5a3a24'); c.px(28,27,'#5a3a24'); c.px(28,28,'#5a3a24'); c.px(27,26,'#ff9a4a'); c.px(28,24,'#c8ccd2'); c.px(29,23,'#9aa0a8')
    if 'sweat' in X: c.px(33,16,'#bfe8ff'); c.px(33,17,'#9fd8ff'); c.px(34,17,'#bfe8ff'); c.px(33,18,'#7cc8f4')
    if 'barnacles' in X:
        for p_ in ((13,15),(14,15),(30,28),(31,27),(16,30)): c.px(*p_,'#d8d0bc')
        c.px(14,16,'#8a8270'); c.px(31,28,'#8a8270')
    if 'wrinkles' in X:
        for p_ in ((14,24),(15,25),(30,24),(29,25),(20,18),(23,18)): c.px(*p_,mix(sk,'#3a2418',0.35))
    if 'halo' in X:
        for xx in range(13,32): c.px(xx,0,'#fff6c8')
        for xx in range(12,33): c.px(xx,1,'#f6d870')
    if outfit in ('coat','longcoat','suit'):
        for yy in (34,37): c.px(16,yy,GOLD); c.px(28,yy,GOLD)
    if outfit=='armor':
        c.px(22,36,'#c03a3a'); c.px(21,37,'#c03a3a'); c.px(22,37,'#f05a5a'); c.px(23,37,'#c03a3a'); c.px(22,38,'#c03a3a')
    if wp=='brolly': pass
    if hat=='tricorn': c.px(22,6,GOLD); c.px(21,7,GOLD); c.px(23,7,GOLD); c.px(22,8,'#fff2a8')
    if hat=='aviator': c.px(15,7,'#ffffff'); c.px(25,7,'#ffffff')
    if wp=='cutlass': c.px(2,15,'#ffffff'); c.px(3,18,'#ffffff')
    if hat=='dive':
        for yy,xx in ((14,26),(15,27),(16,27)): c.px(xx,yy,'#bfe8ff')
        ec='#7ef0e6' if hat2==GOLD else hat2
        c.px(18,19,ec); c.px(19,19,ec); c.px(25,19,ec); c.px(26,19,ec)
    return c.c
