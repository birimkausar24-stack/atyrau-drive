import urllib.request,re,io,sys,concurrent.futures as cf,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc
B='https://overturemaps-us-west-2.s3.amazonaws.com/';R='release/2026-12-16.0/'
import os
x0,y0,x1,y1=map(float,os.environ['BBOX'].split(','))
class H(io.RawIOBase):
    def __init__(s,k,n): s.u=B+k;s.n=n;s.p=0
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0): s.p=o if w==0 else (s.p+o if w==1 else s.n+o);return s.p
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        n=min(n,s.n-s.p)
        if n<=0:return b''
        for t in range(4):
            try:
                d=urllib.request.urlopen(urllib.request.Request(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'}),timeout=60).read();break
            except Exception as e:
                if t==3: raise
        s.p+=len(d);return d
    def readinto(s,b): d=s.read(len(b));b[:len(d)]=d;return len(d)
COLS=os.environ.get('COLS');COLS=COLS.split(',') if COLS else None
def ls(pre):
    o=[];tok=''
    while 1:
        t=urllib.request.urlopen(B+'?list-type=2&prefix='+pre+(('&continuation-token='+urllib.parse.quote(tok)) if tok else ''),timeout=60).read().decode()
        o+=[(k,int(n)) for k,n in re.findall(r'<Key>(.*?)</Key>.*?<Size>(\d+)</Size>',t)]
        m=re.search('<NextContinuationToken>(.*?)<',t)
        if not m:return o
        tok=m[1]
def one(a):
    k,n=a
    f=pq.ParquetFile(H(k,n),pre_buffer=False);md=f.metadata
    ix={md.schema.column(i).path:i for i in range(md.num_columns)}
    g=[]
    for r in range(md.num_row_groups):
        rg=md.row_group(r);s=lambda c:rg.column(ix['bbox.'+c]).statistics
        if s('xmin').min<=x1 and s('xmax').max>=x0 and s('ymin').min<=y1 and s('ymax').max>=y0:g.append(r)
    if not g:return None
    t=f.read_row_groups(g,columns=COLS);b=t['bbox'].combine_chunks()
    fl=lambda c:pc.struct_field(b,c)
    m=pc.and_(pc.and_(pc.less(fl('xmin'),x1),pc.greater(fl('xmax'),x0)),pc.and_(pc.less(fl('ymin'),y1),pc.greater(fl('ymax'),y0)))
    t=t.filter(m);return t if t.num_rows else None
import urllib.parse
for th,ty in [a.split('/') for a in sys.argv[1:]]:
    fs=ls(f'{R}theme={th}/type={ty}/')
    with cf.ThreadPoolExecutor(24) as e: ts=[t for t in e.map(one,fs) if t]
    if ts:
        t=pa.concat_tables(ts,promote_options='default');pq.write_table(t,ty+'.parquet');print(ty,len(fs),t.num_rows,flush=True)
    else: print(ty,len(fs),0)
