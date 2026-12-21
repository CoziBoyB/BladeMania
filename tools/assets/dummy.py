# Build the gel dummy: posed CC0 body + CC0 skeleton fitted bone by bone + organs + vessels -> GLB
import bpy, sys, math, bmesh
from mathutils import Vector, Matrix, Quaternion
S=sys.argv[1]; OUT=sys.argv[2]; SKULL=sys.argv[3]
def load(f):
    try: bpy.ops.wm.open_mainfile(filepath=f,use_scripts=False)
    except RuntimeError: pass
# ---- skeleton first: pull raw arrays ----
load(S+'/skeleton-with-rig/fgc_skeleton.blend')
arm=bpy.data.objects['Manny_Armature']; arm.data.pose_position='REST'
bpy.context.view_layer.update()
SK={b.name:(arm.matrix_world@b.head_local,arm.matrix_world@b.tail_local) for b in arm.data.bones}
parts={}
for o in bpy.data.objects:
    if o.type!='MESH' : continue
    for m in o.modifiers:
        if m.type=='SUBSURF': m.levels=1 if 'SPINE' not in o.name else 0; m.render_levels=m.levels
    vg={g.index:g.name for g in o.vertex_groups}
    dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); me=ev.data
    vs=[o.matrix_world@v.co for v in me.vertices]
    dom=[]
    for v in me.vertices:
        g=max(v.groups,key=lambda g:g.weight,default=None); dom.append(vg.get(g.group,'') if g else '')
    parts[o.name]=(vs,dom,[tuple(p.vertices) for p in me.polygons])
print('groups',{k:sorted(set(v[1]))[:8] for k,v in parts.items()})
print([k for k in SK if any(t in k for t in('FEMUR','TIBIA','FIBULA','FOOT','TALUS','CALC','SKULL','HEAD','JAW'))])
# ---- brain ----
load(S+'/brain-and-skull/head_1.blend')
def grab(n):
    o=bpy.data.objects[n]
    for m in o.modifiers:
        if m.type=='SUBSURF': m.levels=0
        if m.type=='NODES': m.show_viewport=False
    dg=bpy.context.evaluated_depsgraph_get(); me=o.evaluated_get(dg).data
    return [o.matrix_world@v.co for v in me.vertices],[tuple(p.vertices) for p in me.polygons]
brain=grab('brain')
# ---- body ----
load(S+'/human-basemeshes/Human Basemeshes.blend')
body=bpy.data.objects['basemesh_male']; rig=bpy.data.objects['basemesh_male_rig']
for o in list(bpy.data.objects):
    if o not in (body,rig): bpy.data.objects.remove(o)
rig.hide_set(False); body.hide_set(False)
rig.data.pose_position='POSE'
def rot(name,axis,deg):
    pb=rig.pose.bones[name]; bpy.context.view_layer.update()
    M=pb.matrix.copy(); h=M.translation.copy()
    R=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)
    pb.matrix=R@M; bpy.context.view_layer.update()
for pb in rig.pose.bones: pb.matrix_basis=Matrix()
for s,k in (('.L',1),('.R',-1)):
    rot('upper_arm'+s,'Y',21*k); rot('forearm'+s,'X',14) if False else None
    rot('thigh'+s,'Y',9*k)
    rot('foot'+s,'Y',-9*k)
bpy.context.view_layer.update()
PB={b.name:(rig.matrix_world@b.head,rig.matrix_world@b.tail) for b in rig.pose.bones}
for m in body.modifiers:
    if m.type=='SUBSURF': m.levels=2; m.show_viewport=True
    if m.type=='ARMATURE': m.show_viewport=True
vg={g.index:g.name for g in body.vertex_groups}
dg=bpy.context.evaluated_depsgraph_get(); me=body.evaluated_get(dg).data
BV=[body.matrix_world@v.co for v in me.vertices]; BF=[tuple(p.vertices) for p in me.polygons]
ZN=min(p.z for p in BV)
W=[{vg[g.group]:g.weight for g in v.groups if g.group in vg} for v in me.vertices]
print('body',len(BV),len(BF),'z',ZN,max(p.z for p in BV)); print({k:[round(c,3) for c in v[0]] for k,v in PB.items() if 'f_' not in k and 'palm' not in k and 'thumb' not in k and '.R' not in k})
bpy.ops.wm.read_factory_settings(use_empty=True)
col=bpy.context.scene.collection
def mk(name,vs,fs,smooth=True):
    m=bpy.data.meshes.new(name); m.from_pydata(vs,[],fs); m.update(); o=bpy.data.objects.new(name,m); col.objects.link(o)
    for p in m.polygons: p.use_smooth=smooth
    return o
# split body: which limb owns each face
ARMB=('upper_arm','forearm','hand','palm','f_','thumb'); LEGB=('thigh','shin','foot','toe')
def owner(i):
    w=W[i]; a={}
    for k,x in w.items():
        s='L' if k.endswith('.L') else 'R'
        key='arm'+s if k.startswith(ARMB) else 'leg'+s if k.startswith(LEGB) else 'torso'
        a[key]=a.get(key,0)+x
    return max(a,key=a.get) if a else 'torso'
own=[owner(i) for i in range(len(BV))]
full=mk('full',BV,BF); full.data.update()
N=[Vector(n.vector) for n in full.data.vertex_normals]
from collections import Counter
fo=[Counter(own[i] for i in f).most_common(1)[0][0] for f in BF]
# dressed mask: not head/neck, hands or feet
neckZ=PB['neck'][0].z
def dressed(i):
    w=W[i]; bad=sum(x for k,x in w.items() if k.startswith(('head','hand','palm','f_','thumb','foot','toe')) or k=='neck')
    p=BV[i]
    return 0.0 if bad>0.5 or (own[i]=='torso' and p.z>neckZ+0.005) else 1.0
D=[dressed(i) for i in range(len(BV))]
bpy.data.objects.remove(full)
for key in ('torso','armL','armR','legL','legR'):
    idx={}; vs=[]; ns=[]; ds=[]; fs=[]
    for f,o in zip(BF,fo):
        if o!=key: continue
        nf=[]
        for i in f:
            if i not in idx: idx[i]=len(vs); vs.append(BV[i]); ns.append(N[i]); ds.append(D[i])
            nf.append(idx[i])
        fs.append(nf)
    o=mk('gel_'+key,vs,fs); m=o.data
    ca=m.color_attributes.new('Color','BYTE_COLOR','POINT')
    for i,d in enumerate(ds): ca.data[i].color=(d,d,d,1)
    m.normals_split_custom_set_from_vertices(ns)
# ---- skeleton fit ----
# torso map: hip joint and C7 line up; z scale from that, x/y the same
femur=[k for k in SK if 'FEMUR' in k and k.endswith('.L')][0]
hz=SK[femur][0].z; cz=SK['VERTEBRAE_C7'][0].z
bh=PB['thigh.L'][0].z-0.02; bc=PB['neck'][0].z-0.02
s=(bc-bh)/(cz-hz); print('scale',s,hz,cz)
yoff=-0.012
def T(p):
    z=(p.z-hz)*s+bh; over=max(0.0,z-(bc-0.05)); low=max(0.0,1.30-z)
    return Vector((p.x*s*0.96,p.y*s*0.94+yoff-over*0.27,z))
def segmap(a0,a1,b0,b1,squash=1.0):
    A=a1-a0; B=b1-b0; q=A.rotation_difference(B); k=B.length/A.length
    An=A.normalized()
    def f(p):
        d=p-a0; ax=d.dot(An); r=d-An*ax
        return b0+q@(An*ax*k+r*s*squash)
    return f
def limb(sd):
    e='.'+sd
    H=SK['HUMERUS'+e]; Fo=(H[1],SK['HAND'+e][0]); Ha=(SK['HAND'+e][0],SK['FING_MID_A'+e][0])
    u,fa,h=PB['upper_arm'+e],PB['forearm'+e],PB['hand'+e]; pm=PB['f_middle.01'+e]
    return dict(hum=segmap(H[0],H[1],u[0],u[1]),fore=segmap(Fo[0],Fo[1],fa[0],fa[1]),hand=segmap(Ha[0],Ha[1],h[0],pm[0],0.82))
def leg(sd):
    e='.'+sd
    F=SK[[k for k in SK if 'FEMUR' in k and k.endswith(e)][0]]; Ti=SK[[k for k in SK if 'TIBIA' in k and k.endswith(e)][0]]
    th,sh,ft=PB['thigh'+e],PB['shin'+e],PB['foot'+e]
    foot_s=T(Ti[1])
    d=sh[1]-foot_s
    d.y-=0.030
    return dict(fem=segmap(F[0],F[1],th[0]+Vector((0,0.012,-0.02)),th[1]+Vector((0,0,0))),tib=segmap(F[1],Ti[1],th[1],sh[1]),foot=lambda p:T(p)+d)
L={k:limb(k) for k in 'LR'}; G={k:leg(k) for k in 'LR'}
HB=T(SK['VERTEBRAE_C1(atlas)'][1])
torsoV=[];torsoF=[]
def add(bufV,bufF,vs,fs):
    n=len(bufV); bufV+=vs; bufF+=[tuple(i+n for i in f) for f in fs]
for n,(vs,dom,fs) in parts.items():
    if n.startswith('BONES_ARM'):
        sd=n[-1]; m=L[sd]; o=[]; tor=set()
        def cat(g):
            if g.startswith('HUMERUS'): return 'hum'
            if g.startswith(('RADIUS','ULNA')): return 'fore'
            if g.startswith(('CLAV','SCAP')): return 'T'
            return 'hand'
        c=[cat(g) for g in dom]
        A=[],[]; B=[],[]
        for want,buf in ((('T',),B),(('hum','fore','hand'),A)):
            idx={}
            for f in fs:
                if Counter(c[i] for i in f).most_common(1)[0][0] in want:
                    nf=[]
                    for i in f:
                        if i not in idx: idx[i]=len(buf[0]); buf[0].append(T(vs[i]) if c[i]=='T' else m[c[i]](vs[i]))
                        nf.append(idx[i])
                    buf[1].append(nf)
        mk('bone_arm'+sd,*A); add(torsoV,torsoF,*B)
    elif n.startswith('BONES_LEG'):
        sd=n[-1]; g=G[sd]
        def cat(x): return 'fem' if x.startswith('FEMUR') else 'tib' if x.startswith(('TIBIA','FIBULA','PATELLA','KNEE')) else 'foot'
        mk('bone_leg'+sd,[g[cat(d)](v) for v,d in zip(vs,dom)],fs)
    elif n=='BONES_HEAD': headbox=[T(v) for v in vs]
    else: add(torsoV,torsoF,[T(v) for v in vs],fs)
mk('bone_torso',torsoV,torsoF)
# skull: detailed CC0 skull fitted to the head
bpy.ops.import_scene.gltf(filepath=SKULL)
sk=[o for o in bpy.context.selected_objects if o.type=='MESH']
sv=[];sf=[]
for o in sk: add(sv,sf,[o.matrix_world@v.co for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons])
for o in list(bpy.context.selected_objects): bpy.data.objects.remove(o)
def box(v): return Vector([min(p[i] for p in v) for i in range(3)]),Vector([max(p[i] for p in v) for i in range(3)])
a,b=box(sv); print('skull src',a,b); c0,c1=box(headbox); print('head',c0,c1)
hv=[p for p,w in zip(BV,W) if w.get('head',0)>.5]; g0,g1=box(hv); print('gel head',g0,g1)
top=g1.z-0.011; k=0.215/(b.z-a.z) if (b.z-a.z)>(b.y-a.y)*1.0 else 0.215/(b.z-a.z)
k=min(k,(g1.x-g0.x-0.016)/(b.x-a.x))
cs=(a+b)/2; cy=(g0.y+g1.y)/2+0.006
kx,ky,kz=0.146/(b.x-a.x),0.176/(b.y-a.y),0.205/(b.z-a.z); cy=g1.y-0.022-0.088
F=lambda p:Vector(((p.x-cs.x)*kx,(p.y-cs.y)*ky+cy,(p.z-b.z)*kz+top))
sko=mk('bone_skull',[F(p) for p in sv],sf)
# brain inside the cranium
ba,bb=box(brain[0]); bc_=(ba+bb)/2; sb0,sb1=box([v.co for v in sko.data.vertices])
print('brain src',ba,bb,'skull',sb0,sb1)
# source brain axes: x side, y front/back?, z up  (dims 128 x 173 x 160)
kb=(sb1.x-sb0.x)*0.70/(bb.x-ba.x)
br=mk('org_brain',[Vector(((p.x-bc_.x)*kb,(p.y-bc_.y)*kb*0.80+(sb0.y+sb1.y)/2+0.018,(p.z-bc_.z)*kb*0.8+sb1.z-0.072)) for p in brain[0]],brain[1])
md=br.modifiers.new('d','DECIMATE'); md.ratio=0.45
# ---- organs from metaballs ----
def meta(name,balls,res=0.008):
    mb=bpy.data.metaballs.new(name); mb.resolution=res; mb.threshold=0.05
    for (x,y,z,rx,ry,rz) in balls:
        e=mb.elements.new(type='ELLIPSOID'); e.co=(x,y,z); e.radius=max(rx,ry,rz)*1.35; e.size_x=rx/max(rx,ry,rz); e.size_y=ry/max(rx,ry,rz); e.size_z=rz/max(rx,ry,rz); e.stiffness=2
    o=bpy.data.objects.new(name+'_mb',mb); col.objects.link(o); bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.name=name
    n=bpy.data.objects.new(name,m); col.objects.link(n); bpy.data.objects.remove(o)
    for p in m.polygons: p.use_smooth=True
    return n
cz=(PB['chest'][0].z+PB['chest'][1].z)/2; cyy=PB['chest'][0].y
fz=PB['neck'][0].z; hipz=PB['thigh.L'][0].z
Y=0.0
def zz(t): return hipz+(fz-hipz)*t   # 0 hip joint .. 1 neck base
meta('org_lungL',[(0.070,Y+.02,zz(.80),.040,.052,.060),(0.082,Y+.02,zz(.66),.048,.058,.062)])
meta('org_lungR',[(-0.070,Y+.02,zz(.80),.042,.052,.060),(-0.080,Y+.02,zz(.66),.050,.060,.062)])
meta('org_heart',[(0.018,Y-.030,zz(.695),.036,.030,.042),(0.034,Y-.038,zz(.655),.026,.026,.034),(0.0,Y-.018,zz(.735),.024,.022,.022)])
meta('org_liver',[(-0.060,Y-.02,zz(.500),.062,.052,.036),(-0.010,Y-.032,zz(.505),.052,.036,.024),(0.040,Y-.038,zz(.515),.030,.024,.016)])
meta('org_stomach',[(0.055,Y-.018,zz(.475),.036,.032,.034),(0.045,Y-.030,zz(.425),.030,.026,.028),(0.010,Y-.034,zz(.405),.024,.020,.018)])
meta('org_kidneyL',[(0.058,Y+.036,zz(.40),.020,.018,.034)]); meta('org_kidneyR',[(-0.058,Y+.036,zz(.38),.020,.018,.034)])
# tubes
def tube(name,paths,res=5):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=1.0; cu.bevel_resolution=2; cu.resolution_u=res; cu.use_fill_caps=True
    for pts in paths:
        sp=cu.splines.new('POLY' if len(pts)<3 else 'NURBS'); sp.points.add(len(pts)-1)
        if len(pts)>=3: sp.use_endpoint_u=True; sp.order_u=3
        for p,(x,y,z,r) in zip(sp.points,pts): p.co=(x,y,z,1); p.radius=r
    o=bpy.data.objects.new(name+'_c',cu); col.objects.link(o); bpy.context.view_layer.update()
    m=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n=bpy.data.objects.new(name,m); col.objects.link(n); bpy.data.objects.remove(o)
    for p in m.polygons: p.use_smooth=True
    return n
import random; random.seed(4)
gut=[]
for r in range(5):
    z=zz(.36-.075*r); 
    xs=[-.075,-.045,-.015,.015,.045,.075]; xs=xs if r%2==0 else xs[::-1]
    for i,x in enumerate(xs): gut.append((x*(1-.06*r),Y-.040+(.016 if i%2 else -.008),z+(.012 if i%2 else -.008),.0165))
tube('org_gut',[gut],4)
nk=PB['neck'][0]; hd=PB['head'][0]
v=[]
v.append([(0.012,Y-.006,zz(.73),.011),(0.006,Y-.012,zz(.82),.012),(0.020,Y+.012,zz(.80),.011),(0.012,Y+.016,zz(.60),.0095),(0.004,Y+.008,zz(.35),.0085),(0.002,Y+.004,zz(.16),.008)])
for sd,k in (('L',1),('R',-1)):
    e='.'+sd
    v.append([(0.008*k,Y-.012,zz(.83),.006),(0.026*k,nk.y-.040,nk.z+.0,.0052),(0.034*k,nk.y-.058,nk.z+.055,.005),(0.040*k,hd.y-.028,hd.z+.055,.0042),(0.066*k,hd.y-.020,hd.z+.110,.003)])
    v.append([(0.012*k,Y-.016,zz(.80),.0058),(0.040*k,nk.y-.036,nk.z,.0062),(0.045*k,nk.y-.050,nk.z+.05,.006),(0.048*k,hd.y-.018,hd.z+.03,.005)])
    u,f,h=PB['upper_arm'+e],PB['forearm'+e],PB['hand'+e]
    q=lambda a,b,t,dx,dy:a.lerp(b,t)+Vector((dx*k,dy,0))
    p=[(0.012*k,Y-.010,zz(.84),.0062)]
    for w,r in ((q(nk,u[0],.5,0,-.020)+Vector((0,0,-.02)),.0058),(q(u[0],u[1],.15,-.022,-.012),.005),(q(u[0],u[1],.6,-.020,-.012),.0045),(q(u[0],u[1],1,-.006,-.018),.0042),(q(f[0],f[1],.5,.008,-.016),.0034),(q(f[0],f[1],.98,.010,-.012),.003)): p.append((*w,r))
    v.append(p)
    t,s_=PB['thigh'+e],PB['shin'+e]
    p=[(0.002,Y+.004,zz(.17),.0076)]
    for w,r in ((q(t[0],t[1],.02,-.030,-.040),.0066),(q(t[0],t[1],.35,-.022,-.030),.006),(q(t[0],t[1],.75,-.018,.012),.0054),(q(s_[0],s_[1],.02,0,.024),.005),(q(s_[0],s_[1],.5,-.004,.018),.004),(q(s_[0],s_[1],.95,-.012,.004),.003)): p.append((*w,r))
    v.append(p)
# one object per limb so cut limbs take their vessels with them
tube('ves_torso',[v[0],v[1],v[2],v[5],v[6]]); 
tube('ves_armL',[v[3]]); tube('ves_armR',[v[7]]); tube('ves_legL',[v[4]]); tube('ves_legR',[v[8]])
tube('org_windpipe',[[(0,nk.y-.060,hd.z+.0,.0095),(0,nk.y-.050,nk.z+.01,.0095),(0,Y-.004,zz(.86),.0095)]])
# joint locations for the game
J={k:[round(c,4) for c in (Vector((p[0].x,p[0].y,p[0].z-ZN)))] for k,p in PB.items() if not k.startswith(('f_','palm','thumb'))}
J.update({k+'_tail':[round(c,4) for c in (Vector((p[1].x,p[1].y,p[1].z-ZN)))] for k,p in PB.items() if k.startswith(('head','hand','foot','forearm','shin'))})
import json; json.dump(J,open(OUT+'.json','w'))
for o in col.objects:
    o.location.z-=ZN
    m=bpy.data.materials.get(o.name.split('_')[0]) or bpy.data.materials.new(o.name.split('_')[0]); o.data.materials.clear(); o.data.materials.append(m)
bpy.context.view_layer.update()
print({o.name:len(o.data.polygons) for o in col.objects})
bpy.ops.export_scene.gltf(filepath=OUT+'.glb',export_format='GLB',export_apply=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_normals=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'.blend')
