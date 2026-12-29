"""Grader never receives a method, model, run time, explanation, or augmented prompt."""
import re,json
def unique(items):
    d={}
    for k,v in items:
        if k in d: raise ValueError('duplicate')
        d[k]=v
    return d
def parse(answer):
    t=re.sub(r'^\s*\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60\s*$','',answer).strip()
    try: data=json.loads(t,object_pairs_hook=unique)
    except ValueError:return {}
    return data if isinstance(data,dict) else {}
def checks(x,s):
    if not isinstance(s,str):return [False]
    s=s.strip()
    if x.get('kind')=='memo':
        return [not x.get('exact') or (len(s)==x['limit'] and not re.search(r'\s',s)),x.get('required','') in s,s.startswith(x['start']),s.endswith(x['end']),x['phrase'] in s,x['when'] in s,
            x['site'] in s,not any(v in s for v in x['banned']),re.findall('[0-9]+',s)==re.findall('[0-9]+',x['when']),len(s)<=x['limit'],'\n' not in s]
    if x.get('kind')=='copy':
        z=s.split('/')
        if len(z)!=2:return [False]
        both=[set(z[0])&set(z[1])=={x['must']},not set(s)&set(x.get('forbid',''))]
        for i,v in enumerate(z):
            both += [bool(re.fullmatch('[一-鿿]+',v)),len(v)==x['size'],v.startswith(x['first'][i]),v.endswith(x['ends'][i]),v[x['idx']-1:x['idx']]==x['must'],len(set(v))==len(v)]
        return both
    s=s.translate(str.maketrans('，／：？−',' ,/:?-'.strip()))
    return [s==x['a']]
def score(rows,rec):
    vals=parse(rec['answer']) if rec['status']=='ok' else {}
    graded=[]
    for x in rows:
        s=vals.get(x['key']);c=checks(x,s)
        graded.append({'id':x['family'],'pass':int(all(c)),'present':s is not None,'value':s})
    return sorted(graded,key=lambda a:a['id'])
if __name__=='__main__':
    from design import packet,HERE,load
    r=load(HERE/'pilot.json')
    scores=score(packet(500),r)
    print(r['status'],r['elapsed'],r['usage'],sum(i['pass'] for i in scores))
    for s in scores:
        if not s['pass']:print(s,next(x for x in packet(500) if x['family']==s['id'])['a'])
