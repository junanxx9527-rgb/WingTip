"""Restartable supervisor. One worker per study. Writes one immutable final receipt per allocation."""
import sys,time,os,msvcrt,traceback
from concurrent.futures import ThreadPoolExecutor
from client import HERE,run,load,dump,sha,version
from design import prompt
import threading
SIM='--simulate' in sys.argv
FIELD='--field' in sys.argv
ROOT=HERE/('selftest' if SIM else 'field' if FIELD else 'main')
ROOT.mkdir(parents=True,exist_ok=True)
CONTROL=ROOT/'control.json'
STATE=ROOT/'status.json'
LIMIT=3
def mode():
    return load(CONTROL)['request'] if CONTROL.exists() else 'pause'
def receipt(job): return ROOT/'receipts'/(job+'.json')
def start():
    lock=(ROOT/'worker.lock').open('ab+')
    try:msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    except OSError:return
    now=time.time()
    state={'pid':os.getpid(),'started':now,'stage':'初始化','at':now,'last':now,'running':{},'done':0,'total':0,'error':'','recent':[]}
    mutex=threading.Lock()
    def save(stage):
        with mutex:
            state.update(stage=stage,at=time.time())
            dump(STATE,state)
    save('初始化')
    try:
        if SIM:
            order=['SIM%02d'%i for i in range(12)]
            v='simulation'
        else:
            frozen=HERE/('field-frozen.json' if FIELD else 'frozen.json')
            manifest=load(HERE/('field-lock.json' if FIELD else 'lock.json'))
            for k,h in manifest['hash'].items():
                if sha((HERE/k).read_bytes())!=h:raise ValueError(k+' 与冻结版本不同')
            data=load(frozen)
            v=version()
            if v!=manifest['cli']:raise ValueError('CLI 版本有变')
            order=data['order']
        assert len(order)==len(set(order))
        pending=[j for j in order if not receipt(j).exists()]
        state.update(total=len(order),done=len(order)-len(pending),cli=v)
        save('准备就绪')
        def task(job):
            def watch(pid):
                with mutex:state['running'][job]={'pid':pid,'start':time.time()}
            if SIM:q='模拟';fixtures=None
            elif FIELD:
                spec=data['jobs'][job];q=spec['prompt'];fixtures=spec['files']
            else:
                q=prompt(data['rounds'][int(job[:2])],job[3:]);fixtures=None
                assert sha(q)==data['prompts'][job]
            result=run(q,fixtures,watch,simulate=SIM)
            result.update(job=job,cli=v)
            return result
        futures={};halt=''
        with ThreadPoolExecutor(max_workers=LIMIT) as pool:
            while True:
                for j,f in list(futures.items()):
                    if not f.done():continue
                    del futures[j]
                    with mutex:state['running'].pop(j,None)
                    try:r=f.result()
                    except Exception as e:
                        state['error']=str(e)[:240];halt='异常停止';continue
                    state['last']=time.time()
                    state['recent']=(state['recent']+[f"{j}  {r['status']}  {r['elapsed']:.1f}s"])[-9:]
                    if r['status']=='transport':
                        # No answer received. At most one fresh session for this allocation.
                        failed=ROOT/'transport'/(j+'.json')
                        if not failed.exists():
                            dump(failed,r);pending.append(j)
                            if r['cause'] in ['usage limit','quota','rate limit','429','401','403','not supported']:
                                state['error']=j+' '+r['cause'];halt='等待恢复'
                            elif len(list(failed.parent.glob('*.json')))>=6:
                                state['error']='累计六次连接异常，请核对服务状态';halt='等待恢复'
                            continue
                    assert not receipt(j).exists()
                    dump(receipt(j),r)
                    state['done']+=1
                wish=mode()
                if not pending and not futures and not halt:
                    save('完成');break
                if wish=='stop' or halt:
                    if not futures:
                        save(halt or '已停止');break
                    save('正在停止，收完当前会话')
                elif wish!='run':
                    save('正在暂停，收完当前会话' if futures else '已暂停')
                else:
                    while pending and len(futures)<LIMIT:
                        j=pending.pop(0)
                        with mutex:state['running'][j]={'pid':0,'start':time.time()}
                        futures[j]=pool.submit(task,j)
                    save('运行中')
                time.sleep(.45)
    except Exception as e:
        state['error']=str(e)[:240]
        save('异常停止')
        raise
    finally:lock.close()
if __name__=='__main__':start()
