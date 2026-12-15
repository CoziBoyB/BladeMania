"""Render every chibi in cast.py.
usage: python build_chibis.py OUT_DIR [id ...]
writes OUT_DIR/sprites/chibi/<id>.png (animation sheet), OUT_DIR/sprites/chibi_single/<id>.png (idle frame),
OUT_DIR/previews/chibi_cast_sheet.png, and merges the entries into OUT_DIR/index.json if it exists
(otherwise writes OUT_DIR/chibi_index.json). The contact sheet always shows only the ids built in this run."""
import os,sys,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from cast import CAST
from anim import sheet,CELL,ROWS,frames,cell
FPS={'idle':3,'attack':10,'hit':8,'defeat':4}
def faction(i): return i.split('_')[0].replace('warden','wardens').replace('wardenss','wardens') if not i.startswith(('enemy','boss')) else 'enemy'
def main(out,ids=None):
    ids=ids or list(CAST)
    for d in ('sprites/chibi','sprites/chibi_single','previews'): os.makedirs(os.path.join(out,d),exist_ok=True)
    idx=[]
    for i in ids:
        sp=CAST[i]; sh,counts=sheet(sp); sh.save(os.path.join(out,'sprites/chibi',i+'.png'))
        sk=dict(sp); sk.pop('name',None)
        from chibi import ch
        ch(**sk).img().save(os.path.join(out,'sprites/chibi_single',i+'.png'))
        idx.append(dict(id=i,name=sp['name'],faction=faction(i),style='chibi_v4',file=f'sprites/chibi/{i}.png',single=f'sprites/chibi_single/{i}.png',
                        cell=list(CELL),facing='front',weapon_hand='screen_left',anchor='bottom_centre',
                        anims={n:dict(row=r,frames=counts[n],fps=FPS[n]) for r,n in enumerate(ROWS)}))
        print('ok',i)
    # contact sheet of idle frames
    cols=6; W,H=CELL; rows=(len(ids)+cols-1)//cols
    cs=Image.new('RGBA',(cols*W,rows*H),(0,0,0,0))
    for n,i in enumerate(ids): cs.alpha_composite(Image.open(os.path.join(out,'sprites/chibi_single',i+'.png')),((n%cols)*W+2,(n//cols)*H))
    cs.save(os.path.join(out,'previews/chibi_cast_sheet.png'))
    ip=os.path.join(out,'index.json')
    if os.path.exists(ip):      # merge straight into the game's index: same id = replace
        d=json.load(open(ip)); cur={e['id']:e for e in d.get('chibi',[])}
        for e in idx: cur[e['id']]=e
        d['chibi']=list(cur.values()); json.dump(d,open(ip,'w'),indent=1); print('merged',len(idx),'entries into',ip)
    else:
        json.dump(idx,open(os.path.join(out,'chibi_index.json'),'w'),indent=1)
if __name__=='__main__':
    main(sys.argv[1] if len(sys.argv)>1 else 'out', sys.argv[2:] or None)
