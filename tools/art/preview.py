"""Quick looks for people (not game assets).
  python preview.py sheet  ASSETS_DIR OUT.png [scale]          contact sheet of every chibi idle frame
  python preview.py battle ASSETS_DIR OUT.png party_id,party_id,party_id enemy_id,enemy_id
      composes the FF-style battle field: party on the right facing left, enemies mirrored on the left.
Always open the PNG and look at it before calling a change finished."""
import os,sys,json
from PIL import Image, ImageOps
def sheet(assets,out,scale=3):
    p=os.path.join(assets,'previews/chibi_cast_sheet.png'); a=Image.open(p)
    bg=Image.new('RGBA',a.size,(246,245,242,255)); bg.alpha_composite(a)
    bg.resize((a.width*scale,a.height*scale),Image.NEAREST).save(out)
def battle(assets,out,party,foes,scale=3):
    f=Image.open(os.path.join(assets,'backgrounds/battle_reef_dusk.png')).convert('RGBA')
    one=lambda i:Image.open(os.path.join(assets,'sprites/chibi_single',i+'.png'))
    for i,(x,y) in zip(party,[(122,56),(138,82),(120,106)]): f.alpha_composite(one(i),(x,y))
    for i,(x,y) in zip(foes,[(10,58),(0,98),(30,78)]): f.alpha_composite(ImageOps.mirror(one(i)),(x,y))
    f.resize((f.width*scale,f.height*scale),Image.NEAREST).save(out)
if __name__=='__main__':
    m=sys.argv[1]
    if m=='sheet': sheet(sys.argv[2],sys.argv[3],int(sys.argv[4]) if len(sys.argv)>4 else 3)
    else: battle(sys.argv[2],sys.argv[3],sys.argv[4].split(','),sys.argv[5].split(','))
