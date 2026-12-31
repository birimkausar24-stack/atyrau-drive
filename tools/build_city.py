"""Overture parquet -> compact game data. Usage: python3 build_city.py <parquet dir> <out dir>"""
import sys,json,math,re,random,os
import numpy as np, shapely, pyarrow.parquet as pq
from shapely.geometry import box,Point,LineString
from shapely.ops import unary_union,transform
from shapely.strtree import STRtree
from multiprocessing import Pool
SRC,OUT=sys.argv[1:3]
# Mercator scaled to true size at Atyrau: shapes stay exact over the whole region. y = south
LON,LAT=51.905,47.105; KX=111320*math.cos(math.radians(LAT)); KR=KX*180/math.pi; M0=math.asinh(math.tan(math.radians(LAT)))
TS=500; CT=10; FT=60   # tile 500 m, work cell 5 km, file 30 km
random.seed(6)
def R(n,cols): return pq.read_table(f'{SRC}/{n}.parquet',columns=cols).to_pylist()
def P(b):
    g=shapely.from_wkb(b)
    return shapely.transform(g,lambda a:np.column_stack([(a[:,0]-LON)*KX,-(np.arcsinh(np.tan(np.radians(a[:,1])))-M0)*KR]))
OBL=shapely.union_all([P(x['geometry']) for x in pq.read_table(f'{SRC}/division_area.parquet',filters=[('subtype','=','region'),('class','=','land')]).to_pylist() if x['names']['primary']=='Атырау облысы']).simplify(150)
W=OBL.buffer(400);shapely.prepare(W);SEA=OBL.buffer(9000)
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    return [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def lines(g):
    if g.is_empty: return []
    if g.geom_type in('LineString','LinearRing'): return [LineString(g.coords)]
    return [p for q in getattr(g,'geoms',[]) for p in lines(q)]
def U(l): return shapely.union_all([shapely.make_valid(x) for x in l]) if l else shapely.Polygon()
LAND=[] # landmark footprints dropped (custom models)
def tile_index(l):
    return STRtree(l)

WID={'trunk':9,'primary':14,'secondary':11.5,'tertiary':9,'residential':6.5,'unclassified':6.5,'living_street':6,'service':4.6,'unknown':5}
ONE={'trunk':9,'primary':9,'secondary':8,'tertiary':7}
RANK={'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'unclassified':4,'living_street':4,'unknown':5,'service':5}
KK=dict([('Курмангазы','Құрманғазы'),('Абая Кунанбаева','Абай Құнанбайұлы'),('Абая','Абай'),('Зейнолла Кабдолова','Зейнолла Қабдолов'),('Азаттык','Азаттық'),
('Габбаса Муханбедьярова','Ғаббас Мұханбедияров'),('Караша Калиева','Қараша Қалиев'),('Сыпыра жырау','Сыпыра жырау'),('Койшыгали Доскалиева','Қойшығали Досқалиев'),
('Владимирского','Владимирский'),('Сарбала Қадыралиева','Сарбала Қадыралиев'),('Супыша Хасанова','Сүпыш Хасанов'),('Орынгали Смагулова','Орынғали Смағұлов'),('Толе би','Төле би'),
('Карасай Батыра','Қарасай батыр'),('Алима Бактыбаева','Алим Бақтыбаев'),('Каршыга Ахмедиярова','Қаршыға Ахмедияров'),('Сатыбалдиева','Сатыбалдиев'),('Нысанбаева','Нысанбаев'),
('Талгата Бигельдинова','Талғат Бигелдинов'),('Зейноллы Гумарова','Зейнолла Ғұмаров')])
def names(n):
    if not n or not n['primary']: return None
    p=n['primary'].strip();c=dict(n['common'] or []);kk=c.get('kk');ru=c.get('ru')
    if not kk:
        m=re.match(r'^(улица|проспект|переулок|проезд)\s+(.*)$',p,re.I) or re.match(r'^()(.*?)\s+(улица|проспект)$',p,re.I)
        kk=p
        if m:
            t=(m[1] or m[3]).lower();b=m[2].strip();b=KK.get(b,b)
            kk=b+{'улица':' көшесі','проспект':' даңғылы','переулок':' тұйығы','проезд':' өтпежолы'}[t]
        elif p in KK: kk=KK[p]+' көшесі'
        kk=kk.replace('Астрахань — Актау','Астрахан — Ақтау тас жолы').replace('Астрахань-Атырау','Астрахан — Атырау тас жолы').replace('Астрахань-Актау','Астрахан — Ақтау тас жолы').replace('Трасса Атырау-Доссор','Атырау — Доссор тас жолы')
    if not ru:
        ru=p
        m=re.match(r'^(.*) (көшесі|көшесi|даңғылы)$',p)
        if m: ru={'к':'ул. ','д':'пр. '}[m[2][0]]+m[1]
    return (kk,ru)
seg=R('segment',['subtype','class','subclass','names','connectors','access_restrictions','road_flags','geometry'])
NM=[];NI={}
def ni(n):
    if n is None: return -1
    if n not in NI: NI[n]=len(NM);NM.append(n)
    return NI[n]

print('read')
WAT=[]
for x in R('water',['class','geometry']):
    g=P(x['geometry'])
    if 'Polygon' in g.geom_type and g.area>(1500 if g.distance(Point(0,0))<12000 else 6000) and x['class']!='swimming_pool' and g.intersects(SEA): WAT.append(shapely.make_valid(g))
ASPH=[];MAINR=[];PATH=[];RAIL=[];edges=[];pos={}
for s in seg:
    if s['subtype'] not in('road','rail'): continue
    g=P(s['geometry'])
    if not W.intersects(g): continue
    c=s['class']
    if s['subtype']=='rail': RAIL.append(g);continue
    if c in('footway','pedestrian','cycleway','path','steps'):
        if s['subclass']!='crosswalk' and c!='path': PATH.append((g,2.2 if c=='pedestrian' or any('is_bridge' in f['values'] for f in s['road_flags'] or []) else 1.2))
        continue
    if c not in WID: continue
    one=0
    for a in s['access_restrictions'] or []:
        if a['access_type']=='denied' and a['when'] and a['when'].get('heading') and not a['when'].get('mode') and not a['when'].get('during'): one=1 if a['when']['heading']=='backward' else -1
    w=ONE.get(c,WID[c]) if one else WID[c]
    town=math.hypot(g.centroid.x,g.centroid.y)<9000
    if not one and c in('trunk','primary'): w=14 if town else 9
    if s['subclass']=='link': w=5.5
    ASPH.append((g,w));L=g.length
    if RANK[c]<=3 and s['subclass']!='link': MAINR.append((g,w))
    cs=sorted(s['connectors'],key=lambda k:k['at']);co=np.array(g.coords);d=np.r_[0,np.cumsum(np.hypot(*np.diff(co,axis=0).T))]
    for a,b in zip(cs,cs[1:]):
        da,db=a['at']*L,b['at']*L
        if db-da<.3: continue
        pa,pb=g.interpolate(da),g.interpolate(db);A,B=a['connector_id'],b['connector_id'];pos.setdefault(A,(pa.x,pa.y));pos.setdefault(B,(pb.x,pb.y))
        mid=co[(d>da+.3)&(d<db-.3)].tolist();far=abs(pa.x)>9000 or abs(pa.y)>9000
        pts=[list(q) for q in LineString([list(pos[A])]+mid+[list(pos[B])]).simplify(.5 if far else .25).coords]
        if one==-1: A,B=B,A;pts=pts[::-1]
        edges.append([A,B,RANK[c],int(bool(one)),round(w*10),ni(names(s['names'])),pts])
import collections
def scc(E):
    f=collections.defaultdict(list);r=collections.defaultdict(list)
    for e in E:
        f[e[0]].append(e[1]);r[e[1]].append(e[0])
        if not e[3]: f[e[1]].append(e[0]);r[e[0]].append(e[1])
    def reach(g,s):
        seen={s};q=[s]
        while q:
            for v in g[q.pop()]:
                if v not in seen: seen.add(v);q.append(v)
        return seen
    best=set();ks=list(f)
    for _ in range(10):
        k=random.choice(ks);c=reach(f,k)&reach(r,k)
        if len(c)>len(best): best=c
    return best
S=scc(edges);nid={};E=[]
for e in edges:
    ok=e[0] in S and e[1] in S
    for k in e[:2]: nid.setdefault(k,len(nid))
    E.append([nid[e[0]],nid[e[1]],e[2],e[3],e[4],e[5],int(ok)]+[round(v*10) for p in e[6] for v in p])
print('edges',len(E),'routable',sum(e[6] for e in E),'nodes',len(nid),'names',len(NM))
GREEN=[];PARK=[];PLAZA=[];PITCH=[]
for x in R('land_use',['class','subtype','geometry']):
    g=P(x['geometry'])
    if 'Polygon' not in g.geom_type or not W.intersects(g): continue
    c=x['class'];g=shapely.make_valid(g)
    if c in('grass','garden','flowerbed'): GREEN.append(g)
    elif c=='park': PARK.append(g);GREEN.append(g)
    elif c in('plaza','pedestrian'): PLAZA.append(g)
    elif c in('pitch','stadium'): PITCH.append(g)
WOOD=[];TP=[]
for x in R('land',['class','geometry']):
    g=P(x['geometry'])
    if not W.intersects(g): continue
    if x['class'] in('wood','forest') and 'Polygon' in g.geom_type: WOOD.append(shapely.make_valid(g))
    elif x['class']=='tree': TP.append(g.centroid)
    elif x['class']=='tree_row' and g.geom_type=='LineString': TP+=[g.interpolate(d) for d in np.arange(0,g.length,7)]
def ll(lon,lat): return Point((lon-LON)*KX,-(math.asinh(math.tan(math.radians(lat)))-M0)*KR)
DROP=[(ll(51.90055,47.10582),48),(ll(51.91563,47.10503),4),(ll(51.91567,47.10477),4),(ll(51.92282,47.10509),4),(ll(51.92283,47.10486),4)]
NAMED={'Успенский собор':'church','Атырау (Гурьев)':'station','Международный аэропорт Атырау имени Хиуаз Доспановой':'airport'}
OFF={'commercial','retail','hotel','university','college','office','library','government','supermarket','train_station','transportation'}
PUB={'school','kindergarten','hospital','civic','public','mosque','church','cathedral'}
marks={};BLD=[];BG=[]
for x in R('building',['class','subtype','names','height','num_floors','geometry','is_underground']):
    g=P(x['geometry'])
    if x['is_underground'] or not W.contains(g.centroid): continue
    nm=x['names']['primary'] if x['names'] else None;c=x['class']
    near=abs(g.centroid.x)<9000 and abs(g.centroid.y)<9000
    if near and nm in NAMED: marks[NAMED[nm]]=g;continue
    if near and any(g.centroid.distance(p)<r for p,r in DROP): continue
    if c in('roof','shelter','carport') or g.area<14: continue
    BLD.append((c,x['subtype'],nm,x['height'],x['num_floors']));BG.append(g)
print('buildings',len(BG))
tanks=[];sig=[];bus=[];TOW=[]
for x in R('infrastructure',['class','geometry']):
    c=x['class']
    if c not in('storage_tank','traffic_signals','bus_stop','power_tower'): continue
    g=P(x['geometry'])
    if not W.intersects(g): continue
    q=[round(g.centroid.x,1),round(g.centroid.y,1)]
    if c=='storage_tank':
        if g.geom_type=='Polygon' and g.area>20: tanks.append(q+[round(math.sqrt(g.area/math.pi),1)])
    elif c=='power_tower': TOW.append(g.centroid)
    else: (sig if c=='traffic_signals' else bus).append(q)
T={n:STRtree(l) for n,l in dict(a=[g for g,_ in ASPH],m=[g for g,_ in MAINR],p=[g for g,_ in PATH],r=RAIL,w=WAT,g=GREEN,k=PARK,z=PLAZA,f=PITCH,o=WOOD,t=TP,b=BG,e=TOW).items()}
def edgeof(g): return shapely.union_all([p.boundary for p in polys(g)]) if not g.is_empty else g
def q(g,ox,oy,mn=.5):
    o=[]
    for p in polys(g):
        if p.area<mn: continue
        rs=[]
        for r in [p.exterior]+list(p.interiors):
            c=[round((v-o_)*10) for a in list(r.coords)[:-1] for v,o_ in((a[0],ox),(a[1],oy))]
            if len(c)>=6: rs.append(c)
        if rs:o.append(rs)
    return o
def ql(g,ox,oy): return [[round((v-o_)*10) for a in l.coords for v,o_ in((a[0],ox),(a[1],oy))] for l in lines(shapely.line_merge(g) if g.geom_type.startswith('Multi') else g)]
def cell(cc):
    ci,cj=cc;X,Y=ci*CT*TS,cj*CT*TS;B=box(X,Y,X+CT*TS,Y+CT*TS);BM=B.buffer(60);random.seed(ci*7919+cj)
    hit=lambda n,b=BM:T[n].query(b,'intersects')
    ha,hb=hit('a'),hit('b')
    clip=lambda g,b=BM:shapely.clip_by_rect(g,*b.bounds)
    sm=.25 if abs(X)>12000 or abs(Y)>12000 else .12
    water=U([clip(WAT[k]) for k in hit('w')]).simplify(.8)
    asph=U([clip(ASPH[k][0].buffer(ASPH[k][1]/2,quad_segs=3)) for k in ha]).simplify(sm)
    bt=STRtree([BG[k] for k in hb]);urban=lambda p,r=70,n=3:len(bt.query(p.buffer(r,quad_segs=2)))>=n
    hm=hit('m');sd=[]
    for k in hm:
        g,w=MAINR[k]
        if urban(clip(g).centroid if not clip(g).is_empty else g.centroid,160,6): sd.append(clip(g.buffer(w/2+2.8,quad_segs=3)))
    side=U(sd).difference(asph).simplify(sm);path=U([clip(PATH[k][0].buffer(PATH[k][1],cap_style='flat')) for k in hit('p')]).difference(asph).difference(side).simplify(.15)
    plaza=U([clip(PLAZA[k]) for k in hit('z')]).difference(asph).difference(side).difference(water).simplify(.2)
    green=U([clip(GREEN[k]) for k in hit('g')]+[clip(WOOD[k]) for k in hit('o')]).difference(shapely.union_all([asph,side,path,plaza,water])).simplify(.4)
    pitch=U([clip(PITCH[k]) for k in hit('f')]).difference(asph).simplify(.3)
    rail=U([clip(RAIL[k]) for k in hit('r')])
    def lift(g):
        o=[]
        if g.is_empty: return o
        for i in range(CT+1):
            for j in range(CT+1): o+=polys(shapely.clip_by_rect(g,X-60+i*TS,Y-60+j*TS,X-60+(i+1)*TS,Y-60+(j+1)*TS))
        return o
    AT=lift(asph);AI=STRtree(AT);WT=lift(water);WI=STRtree(WT);out={};BP=[]
    def tl(x,y): return out.setdefault((int(x//TS),int(y//TS)),dict(b=[],t=[],m=[],w=[]))
    for k in hb:
        g=BG[k];c,st,nm,ht,fl=BLD[k];ce=g.centroid
        for p in polys(shapely.make_valid(g)):
            p=shapely.Polygon(p.exterior).simplify(.35);a=p.area
            if a<14: continue
            hh=AI.query(p,'intersects');ov=sum(AT[z].intersection(p).area for z in hh)
            if ov>.12*a or sum(WT[z].intersection(p).area for z in WI.query(p,'intersects'))>.3*a: continue
            if ov>0:
                for z in hh: p=p.difference(AT[z].buffer(.6))
                ps=polys(p)
                if not ps: continue
                p=max(ps,key=lambda q:q.area).simplify(.35);p=shapely.Polygon(p.exterior);a=p.area
                if a<14: continue
            BP.append(p)
            if not B.contains(ce): continue
            rr=random.Random(int(ce.x*10)^int(ce.y*10))
            if c=='apartments': t=1
            elif c in OFF or st=='commercial' or (nm and re.search('ТРЦ|Mall|Plaza|Банк|Bank|Hotel|Tower|NCOC|шевройл',nm)): t=2
            elif c in PUB or st in('education','medical','civic','religious'): t=3
            elif c in('industrial','garage','garages','hangar','service','greenhouse'): t=4
            elif fl and fl>=4: t=1 if fl>=5 and a<2500 else 2
            elif a<330: t=0
            elif a<900: t=3
            else: t=4
            f=fl or {0:1 if a<150 or rr.random()<.6 else 2,1:5,2:3,3:2,4:1}[t]
            h=ht or {0:3.1,1:3.0,2:3.7,3:3.6,4:5}[t]*f+{0:.3,1:1.2,2:1,3:.8,4:.4}[t]
            if t==2 and nm and 'Executive' in nm: h=88
            p=shapely.geometry.polygon.orient(p,1);d=tl(ce.x,ce.y);i,j=int(ce.x//TS),int(ce.y//TS)
            d['b'].append([t,round(h*10)]+[round((v-o)*10) for q_ in list(p.exterior.coords)[:-1] for v,o in zip(q_,(i*TS,j*TS))])
    BI=STRtree(BP)
    def free(x,y,r):
        p=Point(x,y).buffer(r,quad_segs=2);return not len(BI.query(p,'intersects')) and not len(AI.query(p,'intersects')) and not len(WI.query(p,'intersects'))
    def add(k,x,y,*r):
        if B.contains(Point(x,y)): tl(x,y)[k]+=[round((x%TS)*10),round((y%TS)*10),*r]
    for k in hit('t'):
        if free(TP[k].x,TP[k].y,.8): add('t',TP[k].x,TP[k].y)
    for l,n,den in((WOOD,'o',110),(PARK,'k',170)):
        for k in hit(n):
            for p in polys(l[k].intersection(B)):
                bx=p.bounds;shapely.prepare(p)
                for _ in range(min(500,int(p.area/den))):
                    x,y=random.uniform(bx[0],bx[2]),random.uniform(bx[1],bx[3])
                    if p.contains(Point(x,y)) and free(x,y,1.5): add('t',x,y)
    for k in hm:
        g,w=MAINR[k];rr=random.Random(int(k));L=g.length
        for d in np.arange(9,L,13):
            p,q2=g.interpolate(d),g.interpolate(min(L,d+1));u=[rr.random(),rr.random()]
            if not B.buffer(20).contains(p) or not urban(p): continue
            dx,dy=q2.x-p.x,q2.y-p.y;m=math.hypot(dx,dy) or 1
            for sdn,uu in((1,u[0]),(-1,u[1])):
                x,y=p.x-dy/m*sdn*(w/2+3.6),p.y+dx/m*sdn*(w/2+3.6)
                if uu<.42 and free(x,y,1.1): add('t',x,y)
        for n,d in enumerate(np.arange(16,L,38)):
            p,q2=g.interpolate(d),g.interpolate(min(L,d+1))
            if not B.buffer(20).contains(p) or not urban(p): continue
            dx,dy=q2.x-p.x,q2.y-p.y;m=math.hypot(dx,dy) or 1;sdn=1 if n%2 else -1;nx,ny=-dy/m*sdn,dx/m*sdn;x,y=p.x+nx*(w/2+1),p.y+ny*(w/2+1)
            if not len(AI.query(Point(x,y),'intersects')): add('m',x,y,round(math.atan2(-ny,-nx)*100))
    for k in hit('e'):
        if free(TOW[k].x,TOW[k].y,3): add('w',TOW[k].x,TOW[k].y)
    bank=water.boundary;res=[]
    for i in range(ci*CT,(ci+1)*CT):
        for j in range(cj*CT,(cj+1)*CT):
            ox,oy=i*TS,j*TS;b=box(ox,oy,ox+TS,oy+TS);C=lambda g:shapely.intersection(g,b);w=C(water);a=C(asph);s=C(side);pa=C(path);d=out.get((i,j)) or dict(b=[],t=[],m=[],w=[])
            wet=not w.is_empty and w.area>1;rails=shapely.Polygon()
            if wet:
                rl=shapely.union_all([a,s,pa]);rails=edgeof(rl).intersection(w.buffer(-.3)).difference(b.boundary.buffer(.05))
            o=dict(i=i,j=j,g=q(b.difference(w),ox,oy) if wet else 0,a=q(a,ox,oy),s=q(s,ox,oy),p=q(pa,ox,oy),n=q(C(green),ox,oy,3),z=q(C(plaza),ox,oy,3),f=q(C(pitch),ox,oy,3),k=ql(C(bank).difference(b.boundary.buffer(.02)),ox,oy) if wet else [],r=ql(rails,ox,oy) if wet else [],l=ql(C(rail),ox,oy),**d)
            o={k:v for k,v in o.items() if k in'ij' or v or (k=='g' and wet)}
            if len(o)>2: res.append(o)
    return cc,res
if __name__=='__main__':
    from shapely.geometry import MultiPoint
    cs=set();SZ=CT*TS
    for l in ([g for g,_ in ASPH],RAIL,BG,WAT,TOW,GREEN):
        for g in l:
            x0,y0,x1,y1=g.bounds
            for i in range(int(x0//SZ),int(x1//SZ)+1):
                for j in range(int(y0//SZ),int(y1//SZ)+1):
                    if (i,j) not in cs and (x1-x0<SZ and y1-y0<SZ or shapely.box(i*SZ,j*SZ,(i+1)*SZ,(j+1)*SZ).intersects(g)) and shapely.box(i*SZ,j*SZ,(i+1)*SZ,(j+1)*SZ).intersects(SEA): cs.add((i,j))
    cs=sorted(cs,key=lambda c:c[0]**2+c[1]**2);print('cells',len(cs),flush=True)
    D=lambda x:json.dumps(x,separators=(',',':'),ensure_ascii=False);F={}
    with Pool(os.cpu_count()) as po:
        for cc,r in po.imap_unordered(cell,cs):
            if r: F.setdefault((cc[0]*CT//FT,cc[1]*CT//FT),[]).extend(r)
    import shutil;shutil.rmtree(OUT,ignore_errors=True);os.makedirs(OUT)
    tot=0
    G={};NAME={}   # busy 30 km cells get their own file, quiet steppe cells share one per 120 km
    for (i,j),l in F.items():
        t=',\n'.join(map(D,l));tot+=len(t);n=f'c_{i}_{j}' if len(t)>4e5 else f's_{i//4}_{j//4}';n=n.replace('-','m');NAME[i,j]=n;G.setdefault(n,[]).append(t)
    for n,l in G.items(): open(f'{OUT}/{n}.json','w').write('[\n'+',\n'.join(l)+'\n]')
    towns=[];seen=set()
    for x in sorted(pq.read_table(f'{SRC}/division.parquet').to_pylist(),key=lambda x:-(x['population'] or 0)):
        n=x['names']['primary'];kk=dict(x['names']['common'] or []).get('kk') or n;ru=dict(x['names']['common'] or []).get('ru') or kk
        if x['subtype']!='locality' or x['class'] is None or kk=='Атырау' or re.search('[A-Za-z]|посел|№',kk): continue
        g=P(x['geometry'])
        if OBL.contains(g) and not any(kk==t[0] and math.hypot(t[2]-g.x,t[3]-g.y)<4000 for t in towns): towns.append([kk,ru,round(g.x),round(g.y),x['population'] or 0])
    nodes=[0]*(2*len(nid))
    for k,n in nid.items(): nodes[2*n],nodes[2*n+1]=round(pos[k][0]*10),round(pos[k][1]*10)
    mk={k:[[round(v,1) for v in c] for c in g.minimum_rotated_rectangle.exterior.coords[:4]] for k,g in marks.items()}
    land=q(shapely.union_all([shapely.make_valid(g) for g in WAT if g.area>60000]).simplify(14),0,0,20000);b=[round(v) for v in OBL.bounds]
    near=q(U([g.intersection(box(-9000,-7000,9000,7000)) for g in WAT if g.intersects(box(-9000,-7000,9000,7000))]).simplify(3),0,0,400)
    open(OUT+'/world.json','w').write('{'+',\n'.join(f'"{k}":{D(v)}' for k,v in dict(box=b,ts=TS,ft=FT,origin=[LON,LAT,KX,KR,M0],files={f'{i},{j}':n for (i,j),n in NAME.items()},names=NM,towns=towns,nodes=nodes,water=near,sea=land,border=q(OBL.simplify(600),0,0),signals=sig,bus=bus,tanks=tanks,marks=mk).items())+',\n"edges":[\n'+',\n'.join(map(D,E))+'\n]}')
    print('files',len(F),'tiles MB',tot/1e6,'max',max(os.path.getsize(OUT+'/'+f) for f in os.listdir(OUT))/1e6,'world',os.path.getsize(OUT+'/world.json')/1e6,'towns',len(towns))
