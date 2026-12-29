from client import HERE,dump,load,sha,version
import datetime
from design import build,prompt
f=HERE/'frozen.json'
assert not f.exists() and not (HERE/'lock.json').exists()
spec=build()
assert len(spec['order'])==160 and len(set(spec['order']))==160
for rows in spec['rounds']:
    assert len(rows)==18 and len(set(x['family'] for x in rows))==18
    assert sum(x['level']=='复杂' for x in rows)==9
    assert prompt(rows,'A')==prompt(rows,'A2')
    assert all(all(x['q'] in prompt(rows,a) for x in rows) for a in spec['arms'])
assert len({x['q'] for row in spec['rounds'] for x in row})==288
dump(f,spec)
files=['design.py','cases.py','challenge.py','score.py','protocol.md','frozen.json','client.py','worker.py','freeze.py']
obj={'at':datetime.datetime.now().astimezone().isoformat(),'cli':version(),'hash':{k:sha((HERE/k).read_bytes()) for k in files}}
dump(HERE/'lock.json',obj);print(obj)
