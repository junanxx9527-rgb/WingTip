from field_worker import client
from client import HERE,sha,dump
from field_design import build
import datetime
spec=build()
assert len(spec['jobs'])==len(set(spec['order']))==64
assert len({sha(str(v['files'])) for v in spec['jobs'].values()})==16
assert all(len({str(spec['jobs'][f'{i:02d}-{a}']['files']) for a in ('A','P','V','PV')})==1 for i in range(16))
assert not (HERE/'field-lock.json').exists() and not (HERE/'field-frozen.json').exists()
v=client.version()
dump(HERE/'field-frozen.json',spec)
files=['client.py','worker.py','field_design.py','field_worker.py','field_freeze.py','score.py','field-protocol.md','protocol.md','field-frozen.json']
obj={'at':datetime.datetime.now().astimezone().isoformat(),'cli':v,'hash':{k:sha((HERE/k).read_bytes()) for k in files}}
dump(HERE/'field-lock.json',obj);print(obj)
