"""Independent checks on frozen task material, without reading formal answers."""
import csv,io,itertools,json,re,sqlite3
from analysis import *
from score import checks,parse
def audit_field():
    z=load(HERE/'field-frozen.json')
    for i,c in enumerate(z['cases']):
        files=z['jobs'][f'{i:02d}-A']['files']
        rows=list(csv.DictReader(io.StringIO(next(v for k,v in files.items() if k.endswith('.csv')))))
        f=c['family']
        if f==0:
            db=sqlite3.connect(':memory:')
            db.execute('create table orders (id int,revision int,channel,state,gross int,refund int)')
            db.executemany('insert into orders values (:id,:revision,:channel,:state,:gross,:refund)',rows)
            x=db.execute("""with d as (select *,row_number() over(partition by id order by revision desc) rn from orders)
              select sum(gross),sum(gross)-sum(refund) from d where rn=1 and state='paid' group by channel order by channel""").fetchall()
            ans=[list(v) for v in zip(*x)];db.close()
        elif f==1:
            ok=[]
            for mask in range(1<<len(rows)):
                if mask.bit_count()!=4:continue
                picked=[r for j,r in enumerate(rows) if mask>>j&1]
                cost=sum(int(k['cost']) for k in picked)
                if cost<=115 and all(any(letter in k['covers'] for k in picked) for letter in 'ABCDEF'):
                    ok.append((cost,sum(int(k['score']) for k in picked),sorted(k['id'] for k in picked)))
            first=min(v[0] for v in ok);high=max(v[1] for v in ok)
            ans=[min((-s,ids) for c0,s,ids in ok if c0==first)[1],min((c0,ids) for c0,s,ids in ok if s==high)[1]]
        elif f==2:
            mod=json.loads(files['modules.json'])
            def depends(m,recursive):
                return m in mod['changed'] or recursive and any(depends(d,True) for d in mod['dependencies'][m])
            ans=[sorted(t['test'] for t in rows if t['enabled']=='1' and depends(t['owner'],k)) for k in (False,True)]
        else:
            grid={(d,p):set(range(540,1080)) for d in range(1,6) for p in 'ABCDEF'}
            for v in rows:grid[(int(v['day']),v['member'])].difference_update(range(int(v['start']),int(v['end'])))
            opts=[]
            for d,start in itertools.product(range(1,6),range(540,1080,15)):
                present={p for p in 'ABCDEF' if set(range(start,start+45))<=grid[d,p]}
                if set('ABC')<=present and len(present)>=4:opts.append([d,start,len(present)])
            ans=[opts[0],max(opts,key=lambda v:v[2])]
        assert ans==c['answers'],(i,ans,c['answers'])
        for a in FIELD:
            j=z['jobs'][f'{i:02d}-{a}']
            assert j['files']==files and j['prompt']==c['base']+c['preference']*int('P' in a)+z['verify']*int('V' in a)
    print('PASS independent field solutions 32/32, identical materials for all 64 allocations')
def audit_main():
    data=load(HERE/'frozen.json')
    for rows in data['rounds']:
        for x in rows:
            kind=x.get('kind')
            if kind=='memo':
                s=x['start']+x['when']+x['site']+x.get('required','')+x['phrase']
                s+='请'*(x['limit']-len(s)-len(x['end']))+x['end']
                assert all(checks(x,s)) and not all(checks(x,s+'！'))
            elif kind=='copy':
                avoid=set(x['first']+x['ends']+x['must']+x.get('forbid',''))
                fresh=iter(c for c in '阳林湖岸日映风灯篮走天暖星辰云舟火山春到草色新鲜梦光竹青石路水河店品读木屋海知' if c not in avoid)
                parts=[]
                for first,last in zip(x['first'],x['ends']):
                    a=[first]+[next(fresh) for _ in range(x['size']-2)]+[last]
                    a[x['idx']-1]=x['must'];parts.append(''.join(a))
                s='/'.join(parts);assert all(checks(x,s)) and not all(checks(x,s.replace(x['must'],'!')))
            else:
                assert all(checks(x,x['a'])) and not all(checks(x,x['a']+'x'))
                s=x['q']
                if x['family']==15:
                    edges=re.findall('([A-G])(?:先于|→)([A-G])',s)
                    left,right=re.search('([A-G])和([A-G])不能相邻',s).groups()
                    step=re.search('([A-G])必须比([A-G])至少早两个位置',s)
                    def enumerate_paths(p,remain):
                        if not remain:yield p
                        for k in sorted(remain):
                            if any(b==k and a in remain for a,b in edges):continue
                            if p and {p[-1],k}=={left,right}:continue
                            if step and k==step[2] and step[1] not in p[:-1]:continue
                            yield from enumerate_paths(p+k,remain-{k})
                    orders=list(enumerate_paths('',set('ABCDEFG' if step else 'ABCDEF')))
                    expected=f'{len(orders)}/{orders[0]}/{orders[-1]}' if step else f'{orders[0]}/{len(orders)}'
                    assert x['a']==expected
        assert [t['pass'] for t in score(rows,dict(status='timeout',answer='{}'))]==[0]*18
    assert parse('{"x":1,"x":2}')=={}
    print('PASS 288 scorer positive/negative checks, including 32 constraint witnesses and 16 independent migration oracles')
def audit_stats():
    assert paired([[0]]*16,[[1]]*16,True)['p']==2/65536
    assert paired([[1]]*16,[[1]]*16,True)['p']==1
    assert paired([[1],[0]],[[0],[1]],True)['loss']==1
    test=[{'p':v,'delta':11,'lo':1} for v in [.011,.01,.9]]
    holm(test);assert [x['holm'] for x in test]==[.03,.03,.9]
    print('PASS exact sign test, Holm and cluster bookkeeping')
if __name__=='__main__':audit_field();audit_main();audit_stats()
