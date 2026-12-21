import bpy,sys,glob,os
from mathutils import Vector
X,OUT=sys.argv[1:3]
want={ # folder: (target tris, tex size, y-up keep origin at base)
 'cross_pein_hammer':(2100,1024),'bench_vice_01':(2900,1024),'tree_stump_01':(7000,1024),'boulder_01':(6000,1024),
 'wooden_bucket_02':(5000,1024),'wooden_barrels_01':(6000,512),'katana_stand_01':(3780,1024),'plastic_bottle_gallon':(4500,512),
 'wooden_cutting_board':(2400,1024),'metal_tool_chest':(6000,512),'worn_metal_rack':(4500,512),'lantern_01':(6000,512),'barrel_stove':(6000,512)}
only=sys.argv[3:] 
for d,(tris,ts) in want.items():
    if only and d not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f=glob.glob(f'{X}/{d}/*.gltf')[0]
    bpy.ops.import_scene.gltf(filepath=f)
    ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if d=='wooden_barrels_01':
        # keep only the first whole barrel cluster
        ms.sort(key=lambda o:o.name); print([o.name for o in ms][:20])
    n=sum(len(o.data.loop_triangles) or sum(len(p.vertices)-2 for p in o.data.polygons) for o in ms)
    r=min(1,tris/n)
    for o in ms:
        bpy.context.view_layer.objects.active=o
        if r<0.98:
            m=o.modifiers.new('d','DECIMATE'); m.ratio=r
    for im in bpy.data.images:
        if im.size[0]>ts: im.scale(ts,ts)
    p=f'{OUT}/{d}.glb'
    bpy.ops.export_scene.gltf(filepath=p,export_format='GLB',export_apply=True,export_image_format='JPEG',export_jpeg_quality=88)
    print('OK',d,n,'->',int(n*r),os.path.getsize(p))
