import sys,time,subprocess,os,tempfile,shutil
sys.argv.append('--simulate')
from monitor import send,read,alive,ROOT,HERE
assert ROOT.resolve()==HERE/'selftest' and not (ROOT/'status.json').exists()
def until(fn,seconds=24):
    t=time.time()
    while time.time()<t+seconds:
        s=read()
        if s and fn(s):return s
        time.sleep(.1)
    raise RuntimeError(read())
def proc():
    return subprocess.Popen([sys.executable,'-B','-X','utf8','worker.py','--simulate'],creationflags=subprocess.CREATE_NO_WINDOW)
send('run')
a=until(lambda s:len(s['running'])==3 and all(i['pid'] for i in s['running'].values()))
send('pause')
b=until(lambda s:s['stage']=='已暂停')
assert b['done']==3 and not b['running'] and all(not alive(i['pid']) for i in a['running'].values())
send('run')
c=until(lambda s:len(s['running'])==3 and s['done']==3)
send('stop')
d=until(lambda s:s['stage']=='已停止' and not alive(s['pid']))
assert d['done']==6
saved={f:f.read_bytes() for f in (ROOT/'receipts').glob('*.json')}
send('run')
e=until(lambda s:s['stage']=='完成' and not alive(s['pid']))
assert e['done']==12 and all(f.read_bytes()==v for f,v in saved.items())
print('PASS',[(s['stage'],s['done']) for s in [a,b,c,d,e]])
assert not ROOT.is_symlink() and all(not f.is_symlink() and not f.is_junction() and (not f.is_file() or f.stat().st_nlink==1) for f in ROOT.rglob('*'))
shutil.rmtree(ROOT)
