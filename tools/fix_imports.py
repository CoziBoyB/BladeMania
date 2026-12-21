# Sets per-file import options Godot can't guess: normal maps, lossless icons and HDR skies.
import glob,re,sys
n=0
for f in glob.glob('godot/assets/**/*.import',recursive=True):
    s=o=open(f).read(); b=f[:-7]
    def put(k,v):
        global s
        s=re.sub(r'(?m)^'+re.escape(k)+r'=.*$',f'{k}={v}',s)
    if re.search(r'_n\.(jpg|png)$',b): put('compress/normal_map',1)
    if b.endswith('.svg'): put('compress/mode',0); put('mipmaps/generate','true')
    if b.endswith('.hdr'): put('compress/mode',0); put('mipmaps/generate','true')
    if b.endswith('_loop.ogg'): put('loop','true')
    if s!=o: open(f,'w').write(s); n+=1
print('patched',n)
