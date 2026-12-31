# Named places of Atyrau city -> game/data/poi.json: [[category, name, x, z, floors?], ...] in game metres.
# usage: python3 build_poi.py <folder with place, building, infrastructure, land_use .parquet> <out.json>
# (fetch them with BBOX=51.72,46.98,52.08,47.24 fetch_overture.py places/place buildings/building base/infrastructure base/land_use)
import sys,math,json,re,collections
import pyarrow.parquet as pq,shapely
SRC,OUT=sys.argv[1:3]
LON,LAT=51.905,47.105;KX=111320*math.cos(math.radians(LAT));KR=KX*180/math.pi;M0=math.asinh(math.tan(math.radians(LAT)))
xy=lambda lo,la:(round((lo-LON)*KX),round(-(math.asinh(math.tan(math.radians(la)))-M0)*KR))
BAD=re.compile(r'Сбербанк|^ИП |Ремус|LAYHER|^Мира$|корпус$|Camp Nou|Учебный центр|МозгоБойня|Golden Rose|^РАШ$|института? С$|имени С$')
B={('education','school'):'school',('education','kindergarten'):'kinder',('education','university'):'uni',('education','college'):'uni',('medical','hospital'):'med',('medical','clinic'):'med',('commercial','retail'):'shop',('commercial','hotel'):'hotel',('transportation','train_station'):'rail',('transit','railway_station'):'rail',('transit','bus_station'):'bus',('civic','fire_station'):'fire',('park','park'):'park',('pedestrian','plaza'):'park',('recreation','stadium'):'sport',('civic','library'):'culture',('entertainment','theme_park'):'park'}
P={'restaurant':'food','cafe':'food','coffee_shop':'food','fast_food_restaurant':'food','hotel':'hotel','hospital':'med','diagnostics_imaging_or_lab_service':'med','pharmacy_and_drug_store':'pharm','gym':'sport','stadium_arena':'sport','swimming_pool':'sport','shopping_mall':'shop','bank_or_credit_union':'bank','police_station':'police','pharmacy':'pharm','train_station':'rail','college_university':'uni','preschool':'kinder','theatre_venue':'culture','movie_theater':'culture','museum':'culture','library':'culture'}
out=[]
norm=lambda n:re.sub(r'[^0-9a-zа-яёәғқңөұүһі]','',n.lower())
def add(c,n,lo,la,f=0):
    n=re.sub(r'\s+',' ',n).strip(' .');x,z=xy(lo,la);k=norm(n)
    if BAD.search(n):return
    if len(k)<3 or len(n)>46:return
    for q in out:
        if q[0]==c and math.hypot(q[2]-x,q[3]-z)<(500 if norm(q[1])==k else 25):return
    out.append([c,n,x,z]+([f] if f else []))
for t in('building','land_use','infrastructure'):
    for r in pq.read_table(f'{SRC}/{t}.parquet').to_pylist():
        n=r['names'] and r['names']['primary']
        if not n:continue
        g=shapely.from_wkb(r['geometry']).representative_point();c=B.get((r['subtype'],r['class']))
        if t=='building' and r['class']=='apartments' and n.startswith('ЖК '):c='home'
        if re.search('Infinity Mall|Baizaar',n):c='shop'
        if c=='shop' and re.fullmatch(r'\d+.*',n):continue
        if re.search('^(Helios|Qazaq Oil)$',n):c='fuel'
        if c:add(c,n,g.x,g.y,r.get('num_floors') or (5 if c=='home' else 0))
for r in sorted(pq.read_table(f'{SRC}/place.parquet').to_pylist(),key=lambda r:-r['confidence']):
    c=P.get(r['basic_category']);n=r['names']['primary']
    if not c or r['confidence']<(.5 if c in('pharm','police') else .75) or '_' in n or re.search('construction|курс|детск.*мебел|доставка',n,re.I):continue
    g=shapely.from_wkb(r['geometry']);add(c,n,g.x,g.y)
json.dump(out,open(OUT,'w'),ensure_ascii=False,separators=(',',':'));print(len(out),collections.Counter(q[0] for q in out))
