"""Read-back from exported tables and raw receipts; never launches a model."""
import json,csv,math,itertools,datetime,hashlib
from pathlib import Path
from collections import Counter
from analysis import OUT,HERE,WEB,load,table
from score import checks,parse
def rows(name):
    with (OUT/name).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def verify(row,pairs):
    a,b=map(sum,zip(*pairs));n=len(pairs)
    counts=Counter(pairs)
    assert (row['n'],row['a'],row['b'],row['win'],row['loss'],row['both'],row['neither'])==(n,a,b,counts[0,1],counts[1,0],counts[1,1],counts[0,0])
    assert math.isclose(row['delta'],100*(b-a)/n,abs_tol=1e-8)
    if a:assert math.isclose(row['relative'],100*(b/a-1),abs_tol=1e-8)
    else:assert row['relative']==None
def exact(row,changes):
    # Dynamic convolution rather than the analysis script's sign matrix.
    h=Counter({0:1})
    for v in changes:
        new=Counter()
        for k,n in h.items():new[k+v]+=n;new[k-v]+=n
        h=new
    p=sum(n for k,n in h.items() if abs(k)>=abs(sum(changes)))/(2**len(changes))
    assert math.isclose(p,row['p'])
def family(items):
    ranked=sorted(items,key=lambda x:x['p'])
    for i,x in enumerate(ranked):
        adj=min(1,max((len(items)-j)*v['p'] for j,v in enumerate(ranked[:i+1])))
        assert math.isclose(x['holm'],adj)
        assert x['large']==(x['delta']>=10 and x['lo']>0 and adj<.05)
def check():
    s=load(OUT/'summary.json')
    source=(WEB/'lift-data.js').read_text(encoding='utf-8')
    web=json.loads(source.removeprefix('window.LIFT=').strip().removesuffix(';'))
    assert all(web[k]==v for k,v in s.items())
    spec=load(HERE/'frozen.json');field=load(HERE/'field-frozen.json')
    rawlinks=load(OUT/'receipt-hashes.json')
    for k,v in rawlinks.items():assert hashlib.sha256((HERE/k).read_bytes()).hexdigest()==v
    m={};f={};day={};day2={};logs=[]
    for study,data in [('main',spec),('field',field)]:
        for job in data['order']:
            p=HERE/study/'receipts'/(job+'.json');r=load(p)
            assert str(p.relative_to(HERE)) in rawlinks
            b=int(job[:2]);a=job[3:];ok=r['status']=='ok';out=parse(r['answer']) if ok else {}
            logs.append((study,job,r['status'],bool(out),r['thread']))
            date=datetime.datetime.fromtimestamp(r['started'],tz=datetime.timezone(datetime.timedelta(hours=8))).date().isoformat()
            if study=='main':
                day.setdefault(b,set()).add(date)
                for x in spec['rounds'][b]:
                    v=out.get(x['key']);t=x['family']+1
                    m[b,a,t]=int(all(checks(x,v)))
                    item=next(o for o in web['products'] if o['block']==b and o['task']==t)
                    assert item['answers'][a]==[m[b,a,t],v] and item['q']==x['q']
            else:
                day2.setdefault(b,set()).add(date)
                c=field['cases'][b]
                valid=[{'policy':k,'result':answer} for k,answer in zip(c['options'],c['answers'])]
                for key,passed in [('valid',out in valid),('match',out.get('policy')==c['target']),('hit',out==valid[c['options'].index(c['target'])])]:
                    f[b,a,key]=int(passed)
                    assert web['examples'][b]['outputs'][a][key]==int(passed)
    assert len(set(x[-1] for x in logs if x[-1]))==s['threads']
    print('receipts',Counter((x[0],x[2],x[3]) for x in logs),'unique threads',s['threads'])
    assert len(m)==len(rows('main-outcomes.csv'))==2880 and len(rows('field-outcomes.csv'))==64
    for r in rows('main-outcomes.csv'):assert m[int(r['block']),r['arm'],int(r['task'])]==int(r['passed'])
    for r in rows('field-outcomes.csv'):
        for k in ['hit','valid','match']:assert f[int(r['block']),r['arm'],k]==int(r[k])
    for r in [*s['overall'],*s['byTask'],*s['levels']]:
        pairs=[(m[b,'A',x['family']+1],m[b,r['arm'],x['family']+1]) for b,g in enumerate(spec['rounds']) for x in g if x['level']==r.get('level',x['level']) and r.get('task',x['family']+1)==x['family']+1]
        verify(r,pairs)
        if 'p' in r:exact(r,[sum(v-u for u,v in pairs[i:i+18]) for i in range(0,288,18)])
    labels=list(dict.fromkeys(r['category'] for r in rows('field-outcomes.csv')))
    for r in s['field']:
        pairs=[(f[i,r['ref'],r['metric']],f[i,r['arm'],r['metric']]) for i,c in enumerate(field['cases']) if r['category'] in ['全部',labels[c['family']]]]
        verify(r,pairs)
        if 'p' in r:exact(r,[v-u for u,v in pairs])
    for key in ['overall','field']:family([r for r in s[key] if 'p' in r])
    print('PASS all 2,944 outcomes, all rates, 11 primary p-values, Holm, 180 task rows, web ↔ raw')
    # Supplementary only: describe batching, restart and sensitivity to the single mixed-day block.
    export=[]
    for label,jobs,groups in [('main',m,day),('field',f,day2)]:
        dates=sorted(set.union(*groups.values()));print(label,Counter(tuple(sorted(v)) for v in groups.values()))
        for r in (s['overall'] if label=='main' else [v for v in s['field'] if v['category']=='全部' and v['ref']=='A']):
            metric=r.get('metric','pass')
            for daylabel in dates+['同日配对合计']:
                blocks=[b for b,d in groups.items() if len(d)==1 and (daylabel in d or daylabel=='同日配对合计')]
                pairs=[(jobs[b,'A',k],jobs[b,r['arm'],k]) for b in blocks for k in (range(1,19) if label=='main' else [metric])]
                if not pairs:continue
                a,b=map(sum,zip(*pairs));n=len(pairs)
                export.append(dict(study=label,metric=metric,day=daylabel,arm=r['arm'],blocks=len(blocks),n=n,a=a,b=b,delta=100*(b-a)/n))
    table('date-sensitivity.csv',export)
if __name__=='__main__':check()
