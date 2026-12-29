"""Offline analysis of all assigned pairs. Does not start any models."""
import csv, json, subprocess, datetime, itertools
from pathlib import Path
from functools import lru_cache
from collections import Counter
import numpy as np
from client import HERE,load,sha,dump,MODEL,EFFORT
from design import ARMS,NAMES,FAMILIES,prompt
from field_design import grade,LABELS
from score import score
OUT=HERE/'results'
WEB=HERE.parent.parent/'web'
FIELD={'A':'自选口径','P':'说清偏好','V':'要求程序复核','PV':'偏好和复核'}
@lru_cache(None)
def samples(n):
    return np.random.default_rng(20261228).integers(0,n,(20000,n))
@lru_cache(None)
def signs(n):
    return 2*((np.arange(2**n,dtype=np.int32)[:,None]>>np.arange(n,dtype=np.int32))&1)-1
def ci(d):
    return list(map(float,np.percentile(d[samples(len(d))].mean(axis=1),[2.5,97.5])))
def paired(x,y,confirm=False):
    x=np.asarray(x,dtype=np.int32);y=np.asarray(y,dtype=np.int32)
    assert x.shape==y.shape and x.ndim==2 and np.isin(x,[0,1]).all() and np.isin(y,[0,1]).all()
    d=(y-x).sum(axis=1);lo,hi=ci(d*100/x.shape[1])
    a=int(x.sum());b=int(y.sum());n=x.size
    obj=dict(n=n,blocks=len(x),a=a,b=b,base=100*a/n,rate=100*b/n,delta=100*(b-a)/n,
        relative=100*(b-a)/a if a else None,win=int((y>x).sum()),loss=int((y<x).sum()),
        both=int((x*y).sum()),neither=int(((1-x)*(1-y)).sum()),lo=lo,hi=hi,flat=bool(np.ptp(d)==0))
    if confirm:obj['p']=float((abs(signs(len(d))@d)>=abs(d.sum())).mean())
    return obj
def holm(items):
    adj=0.
    for i,item in enumerate(sorted(items,key=lambda x:x['p'])):
        adj=max(adj,min(1.,item['p']*(len(items)-i)))
        item.update(holm=adj,large=bool(item['delta']>=10 and item['lo']>0 and adj<.05))
def table(path,rows):
    assert rows and len(rows)>0
    with (OUT/path).open('w',encoding='utf-8-sig',newline='') as s:
        w=csv.DictWriter(s,fieldnames=list(dict.fromkeys(k for x in rows for k in x)))
        w.writeheader()
        for row in rows:w.writerow({k:round(v,6) if isinstance(v,float) else v for k,v in row.items()})
def read(study):
    field=study=='field';prefix='field-' if field else ''
    root=HERE/study
    spec=load(HERE/(prefix+'frozen.json'));lk=load(HERE/(prefix+'lock.json'))
    for file,h in lk['hash'].items():assert sha((HERE/file).read_bytes())==h,file
    t=datetime.datetime.fromisoformat(lk['at']).timestamp()
    assert load(root/'status.json')['stage']=='完成',study+' 尚未完成'
    paths={f.stem:f for f in (root/'receipts').glob('*.json')}
    assert set(paths)==set(spec['order'])
    recs={};hashes={}
    for j in spec['order']:
        f=paths[j];r=load(f)
        assert r['job']==j and r['cli']==lk['cli'] and r['model']==MODEL and r['effort']==EFFORT
        assert r['started']>t and r['end']>=r['started']
        q=spec['jobs'][j]['prompt'] if field else prompt(spec['rounds'][int(j[:2])],j[3:])
        assert r['prompt_sha256']==sha(q)
        if not field:assert spec['prompts'][j]==sha(q)
        recs[j]=r;hashes[str(f.relative_to(HERE))]=sha(f.read_bytes())
    trans={f.stem:load(f) for f in (root/'transport').glob('*.json')}
    for j,r in trans.items():
        assert j in recs and r['status']=='transport' and r['end']<=recs[j]['started']
        f=root/'transport'/(j+'.json');hashes[str(f.relative_to(HERE))]=sha(f.read_bytes())
    return spec,lk,recs,hashes,trans
def usage(recs):
    r=list(recs)
    times=np.array([x['elapsed'] for x in r])
    return dict(sessions=len(r),ok=sum(x['status']=='ok' for x in r),
        seconds=float(times.mean()),median=float(np.median(times)),
        tools=sum(bool(x['tools']) for x in r),calls=sum(len(x['tools']) for x in r),
        tool_ok=sum(any(t=='command_execution' and e==0 for t,e in x['tools']) for x in r),
        **{k:sum(x['usage'].get(k,0) or 0 for x in r) for k in ['input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens']})
def metadata(data,arms):
    spec,lk,recs,h,trans=data
    allr=[*recs.values(),*trans.values()]
    return dict(cli=lk['cli'],locked=lk['at'],start=min(x['started'] for x in allr),end=max(x['end'] for x in allr),
        attempts=usage(allr),retries=list(trans),statuses=dict(Counter(r['status'] for r in recs.values())),
        arms={a:usage(r for j,r in recs.items() if j.split('-')[1]==a) for a in arms})
def analyse():
    m=read('main');f=read('field')
    threads=[r['thread'] for data in [m,f] for r in data[2].values() if r['thread']]
    assert len(threads)==len(set(threads))
    OUT.mkdir(exist_ok=True)
    dump(OUT/'receipt-hashes.json',{**m[3],**f[3]})
    names=dict(NAMES)
    names.update(json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {methods} from './plugins/wingtip/engine.mjs';console.log(JSON.stringify(Object.fromEntries(Object.entries(methods).map(([k,x])=>[k,x.title]))))"],cwd=WEB.parent).decode()))
    main=m[0];field=f[0];prods=[];records=[];mats={};by_task=[];levels=[]
    for a in ARMS:
        values=[]
        for b,rows in enumerate(main['rounds']):
            j=f'{b:02d}-{a}';r=m[2][j];g=score(rows,r);values.append([p['pass'] for p in g])
            for z in g:
                i=z['id'];x=next(v for v in rows if v['family']==i)
                records.append(dict(job=j,block=b,task=i+1,category=FAMILIES[i][0],level=x['level'],
                    arm=a,method=FAMILIES[i][1 if a=='S' else 3] if a in ('S','T') else a,
                    passed=z['pass'],present=z['present'],key=x['key'],status=r['status']))
        mats[a]=np.array(values)
    overall=[]
    lev=np.array([[x['level'] for x in sorted(row,key=lambda y:y['family'])] for row in main['rounds']])
    assert all((lev=='复杂').sum(axis=0)==8) and all((lev=='常规').sum(axis=1)==9)
    for a,y in mats.items():
        row=dict(arm=a,name=NAMES[a],**paired(mats['A'],y,a not in ('A','A2')))
        row['vsA2']=paired(mats['A2'],y)['delta']
        overall.append(row)
        for k in ('常规','复杂'):
            part=lambda arr:arr[lev==k].reshape(16,9)
            levels.append(dict(level=k,arm=a,name=NAMES[a],**paired(part(mats['A']),part(y))))
        for i,(cat,s,ss,t,tt) in enumerate(FAMILIES):
            code,tip=(s,ss) if a=='S' else (t,tt) if a=='T' else (a,ARMS[a])
            by_task.append(dict(task=i+1,category=cat,arm=a,method=code,name=names[code],tip=tip,
                **paired(mats['A'][:,[i]],y[:,[i]]),vsA2=paired(mats['A2'][:,[i]],y[:,[i]])['delta']))
    holm([x for x in overall if 'p' in x])
    assert len(set(x['method'] for x in by_task if x['arm'] not in ['A','A2']))==42
    for b,rows in enumerate(main['rounds']):
        graded={a:score(rows,m[2][f'{b:02d}-{a}']) for a in ARMS}
        for x in rows:
            i=x['family']
            prods.append(dict(block=b,task=i+1,level=x['level'],q=x['q'],a=x['a'] or '按题面字数、字词和位置等硬约束逐项检查',
                answers={a:[g[i]['pass'],g[i]['value']] for a,g in graded.items()}))
    table('main-outcomes.csv',records);table('main-overall.csv',overall)
    table('main-by-task.csv',by_task);table('main-difficulty.csv',levels)
    frows=[];fdata=[];fstats=[];effects=[]
    for i,c in enumerate(field['cases']):
        answers={}
        for a in FIELD:
            j=f'{i:02d}-{a}';r=f[2][j];v=grade(c,r)
            frows.append(dict(job=j,block=i,category=LABELS[c['family']],arm=a,target=c['target'],
                         choice=v['choice'],hit=v['hit'],valid=v['valid'],match=v['match'],status=r['status']))
            answers[a]=v
        fdata.append({**c,'outputs':answers,'block':i,'files':field['jobs'][f'{i:02d}-A']['files']})
    for metric in ['hit','valid','match']:
        mat={a:np.array([[z['outputs'][a][metric]] for z in fdata]) for a in FIELD}
        for i,cat in enumerate(['全部',*LABELS]):
            idx=slice(None) if i==0 else slice((i-1)*4,i*4)
            for base,a in [('A',a) for a in FIELD]+[('V','PV'),('P','PV')]:
                fstats.append(dict(category=cat,metric=metric,ref=base,arm=a,name=FIELD[a],
                    **paired(mat[base][idx],mat[a][idx],metric=='hit' and not i and base=='A' and a!='A')))
            A,P,V,PV=[mat[a][idx].ravel().astype(float) for a in FIELD]
            for contrast,d in [('P',((P-A)+(PV-V))/2),('V',((V-A)+(PV-P))/2),('P×V',PV-P-V+A)]:
                lo,hi=ci(d*100)
                effects.append(dict(metric=metric,category=cat,contrast=contrast,n=len(d),delta=float(d.mean()*100),lo=lo,hi=hi,flat=bool(np.ptp(d)==0)))
    holm([x for x in fstats if 'p' in x])
    table('field-outcomes.csv',frows);table('field-contrasts.csv',fstats);table('field-factorial.csv',effects)
    meta=dict(main=metadata(m,ARMS),field=metadata(f,FIELD))
    table('usage.csv',[dict(study=k,arm=a,**z) for k,v in meta.items() for a,z in v['arms'].items()])
    stats=dict(meta=meta,overall=overall,byTask=by_task,levels=levels,field=fstats,effects=effects,threads=len(threads))
    dump(OUT/'summary.json',stats)
    webdata=dict(**stats,products=prods,examples=fdata,verify=field['verify'])
    (WEB/'lift-data.js').write_text('window.LIFT='+json.dumps(webdata,separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c')+';\n',encoding='utf-8')
    return stats
if __name__=='__main__':
    s=analyse()
    for row in s['overall']+[v for v in s['field'] if v['category']=='全部']:
        print(row.get('metric','main'),row.get('ref','A'),row['arm'],row['b'],row['win'],row['loss'],*[round(row.get(k,0),5) for k in ('delta','lo','hi','holm')])
    print('unique thread ids',s['threads'])
