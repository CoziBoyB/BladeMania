"""Check any game art PNG before it goes into assets/, however it was made (Python toolkit, a pixel-art connector,
hand edits). usage: python check_art.py ASSETS_DIR [file ...]   (no files = every file in the chibi, portraits_hd, fullbody lists)
Fails on: wrong size for its index entry, soft/semi-transparent pixels (anti-aliasing), a filled background,
non-outline pixels touching the canvas edge (clipped art), or too many colours for pixel art."""
import os,sys,json
import numpy as np
from PIL import Image
MAXC={'small':64,'large':160}   # colours per frame cell: chibis stay under 64, HD portraits/full-body under 160
def cells(e):
    if 'cell' in e: return tuple(e['cell'])
    return tuple(e.get('size',(0,0)))
def check(path,cell=None):
    errs=[]; im=Image.open(path)
    if im.mode!='RGBA': errs.append(f'mode {im.mode}, needs RGBA with transparency'); im=im.convert('RGBA')
    a=np.array(im); al=a[...,3]
    if ((al>0)&(al<255)).any(): errs.append(f'{int(((al>0)&(al<255)).sum())} semi-transparent pixels (anti-aliased or blurred)')
    if (al==255).all(): errs.append('no transparent pixels: background not removed')
    if cell:
        cw,ch=cell
        if im.width%cw or im.height%ch: errs.append(f'size {im.size} is not a whole number of {cw}x{ch} cells')
        else:
            for y in range(0,im.height,ch):
                for x in range(0,im.width,cw):
                    c=a[y:y+ch,x:x+cw]; m=c[...,3]>0
                    if not m.any(): continue
                    n=len(np.unique(c[m][:,:3],axis=0))
                    lim=MAXC['small' if cw*ch<=60*60 else 'large']
                    if n>lim: errs.append(f'cell at {x},{y}: {n} colours (max {lim}); probably not clean pixel art')
                    edge=np.concatenate([c[0],c[-1],c[:,0],c[:,-1]]); vis=edge[edge[:,3]>0][:,:3]
                    if len(vis) and vis.mean()>60: errs.append(f'cell at {x},{y}: art touches the cell edge (clipped?)')
    return errs
def main(assets,files=None):
    d=json.load(open(os.path.join(assets,'index.json'))); todo=[]
    for key in ('chibi','portraits_hd','fullbody'):
        for e in d.get(key,[]):
            if 'file' not in e: continue
            todo.append((e['file'],cells(e)))
            if 'showdown' in e: todo.append((e['showdown']['file'],tuple(e['showdown']['cell'])))
    if files: todo=[t for t in todo if t[0] in files or os.path.join(assets,t[0]) in files]+[(f,None) for f in files if not any(f in (t[0],os.path.join(assets,t[0])) for t in todo)]
    bad=0
    for f,cell in todo:
        p=f if os.path.exists(f) else os.path.join(assets,f)
        errs=check(p,cell)
        if errs: bad+=1; print('FAIL',f); [print('   ',e) for e in errs]
    print(f'{len(todo)-bad}/{len(todo)} files pass'); return bad
if __name__=='__main__': sys.exit(1 if main(sys.argv[1],sys.argv[2:]) else 0)
