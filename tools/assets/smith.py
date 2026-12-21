import bpy,sys
from mathutils import Vector
f,out=sys.argv[1:3]
bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False)
keep={'Anvil':'anvil','AnvilBolts':'anvil_bolts','AnvilStand':'anvil_stand','Bellow':'bellow','Forge':'forge','Grindstone':'grindstone','Bucket':'bucket','SmithsHammer':'hammer_a','SmithsHammer3':'hammer_b','Tong Open':'tong_open','Tong2':'tong_a','Pick-up Tong':'tong_b','Bolt Tong':'tong_c','Smiths Rake':'rake','Smiths Shovel':'shovel'}
for o in list(bpy.data.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
for o in list(bpy.data.objects):
    o.name=keep[o.name]
    o.data=o.data.copy()
    for c in list(o.users_collection): c.objects.unlink(o)
    bpy.context.scene.collection.objects.link(o)
    o.hide_viewport=False; o.hide_set(False)
    o.data.transform(o.matrix_world); o.matrix_world.identity()
    vs=[v.co for v in o.data.vertices]
    # anvil + bolts + stand share the anvil's origin; others: centre xy, sit on z=0
    o['_b']=1
    if o.name.startswith('anvil'): c=Vector((0.18,-1.25,0.01))
    else:
        mn=Vector([min(v[i] for v in vs) for i in range(3)]); mx=Vector([max(v[i] for v in vs) for i in range(3)])
        c=(mn+mx)/2; c.z=mn.z if o.name in('bellow','forge','grindstone','bucket') else c.z
    from mathutils import Matrix
    o.data.transform(Matrix.Translation(-c))
    if o.name in('anvil','hammer_a','hammer_b','anvil_stand','forge','grindstone','tong_a','tong_b','tong_c','tong_open','bucket','bellow'):
        if o.name=='anvil':
            s=o.modifiers.new('s','BEVEL'); s.width=0.006; s.segments=3; s.limit_method='ANGLE'; s.angle_limit=0.5
        else:
            s=o.modifiers.new('s','BEVEL'); s.width=0.004; s.segments=2; s.limit_method='ANGLE'; s.angle_limit=0.7
    for p in o.data.polygons: p.use_smooth=True
    w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=False
    print(o.name,[m.name if m else None for m in o.data.materials],[round(x,2) for x in o.dimensions])
for m in bpy.data.materials: # geometry + slot names only; the game supplies the materials
    m.use_nodes=False
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_apply=True,export_image_format='NONE',export_materials='EXPORT')
