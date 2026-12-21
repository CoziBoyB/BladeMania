# Oak and rosewood came with the grain running up the image; turn them so every wood's grain runs along U.
import sys
import numpy as np
from PIL import Image
for n in ('oak','rosewood'):
    for k in 'cno':
        p=f'{sys.argv[1]}/{n}_{k}.jpg'; a=np.array(Image.open(p).convert('RGB'))
        a=np.rot90(a).copy()
        if k=='n': x=a[...,0].copy(); a[...,0]=255-a[...,1]; a[...,1]=x
        Image.fromarray(a).save(p,quality=90)
