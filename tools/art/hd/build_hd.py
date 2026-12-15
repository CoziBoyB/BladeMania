"""Render HD portraits and full-body art for every spec in specs.py (or the ids given).
usage: python build_hd.py ASSETS_DIR [id ...]
writes portraits/hd/<id>.png (rows = expressions, cols = base/blink/talk, 128x160 cells),
portraits/hd/<id>_show.png (showdown pose: intense base + talk), characters/full/<id>.png (128x300),
previews/hd_<faction>.png, and merges 'portraits_hd' and 'fullbody' entries into ASSETS_DIR/index.json."""
import os,sys,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from portrait import portrait,W,H
from fullbody import fullbody
from specs import HD,EXPRS
def main(out,ids=None):
    ids=ids or list(HD)
    for d in ('portraits/hd','characters/full','previews'): os.makedirs(os.path.join(out,d),exist_ok=True)
    P,F=[],[]
    for i in ids:
        s=HD[i]; sh=Image.new('RGBA',(W*3,H*len(EXPRS)),(0,0,0,0))
        for r,e in enumerate(EXPRS):
            for cidx,(b,t) in enumerate(((False,False),(True,False),(False,True))):
                sh.alpha_composite(portrait(s,expr=e,blink=b,talk=t).img(),(cidx*W,r*H))
        sh.save(os.path.join(out,'portraits/hd',i+'.png'))
        a=portrait(s,s['show'],'intense').img(); b=portrait(s,s['show'],'intense',talk=True).img()
        so=Image.new('RGBA',(a.width*2,H),(0,0,0,0)); so.alpha_composite(a,(0,0)); so.alpha_composite(b,(a.width,0))
        so.save(os.path.join(out,'portraits/hd',i+'_show.png'))
        fb=fullbody(s).img(); fb.save(os.path.join(out,'characters/full',i+'.png'))
        P.append(dict(id=i,name=s['name'],faction=i.split('_')[0],file=f'portraits/hd/{i}.png',cell=[W,H],rows=EXPRS,cols=['base','blink','talk'],
                      pose=s.get('pose','crossed'),showdown=dict(file=f'portraits/hd/{i}_show.png',cell=[a.width,H],cols=['intense','intense_talk'],pose=s['show'],
                      note='point pose is 32 px wider on the left: line up right edges with the normal cells' if s['show']=='point' else '')))
        F.append(dict(id=i,name=s['name'],faction=i.split('_')[0],file=f'characters/full/{i}.png',size=list(fb.size),anchor='bottom_centre',
                      use='character select, codex (Dry Texts) entries, cutscenes, menus; scale x1 or x2 nearest-neighbour'))
        print('ok',i)
    # preview: portrait neutral + full body per character
    pv=Image.new('RGBA',(len(ids)*(W+8),H+308),(40,50,62,255))
    for n,i in enumerate(ids):
        pv.alpha_composite(portrait(HD[i]).img(),(n*(W+8),0)); pv.alpha_composite(Image.open(os.path.join(out,'characters/full',i+'.png')),(n*(W+8),H+8))
    pv.save(os.path.join(out,'previews',f'hd_{ids[0].split("_")[0]}.png'))
    ip=os.path.join(out,'index.json')
    if os.path.exists(ip):
        d=json.load(open(ip))
        for key,new in (('portraits_hd',P),('fullbody',F)):
            cur={e['id']:e for e in d.get(key,[]) if not e['id'].endswith('_hd')}
            for e in new: cur[e['id']]=e
            d[key]=list(cur.values())
        json.dump(d,open(ip,'w'),indent=1); print('merged into',ip)
if __name__=='__main__': main(sys.argv[1] if len(sys.argv)>1 else 'out', sys.argv[2:] or None)
