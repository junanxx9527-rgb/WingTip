"""Run ordinary Codex CLI sessions. Never load chat history, keys, or private task material."""
import os, sys, json, time, pathlib, subprocess, tempfile, threading, uuid, hashlib, shutil
from pathlib import Path

HERE=Path(__file__).resolve().parent
MODEL='gpt-6.3-astra'
EFFORT='medium'
TIMEOUT=360
FLAGS=['exec','--ephemeral','--skip-git-repo-check','--no-read-memories','--no-subagents','--web-search','disabled','--sandbox','read-only',
       '--disable','plugins','--disable','apps','--disable','memories','-c','project_doc_max_bytes=0']
for name in ('rea','node_repl','agent-browser','openaiDeveloperDocs'):
    FLAGS+=['-c',f'mcp_servers.{name}.enabled=false']
FLAGS+=['--model',MODEL,'--effort',EFFORT,'--json']

def cli():
    exe=os.environ.get('CODEX_APP_RUNTIME_CLI_PATH')
    if not exe or not Path(exe).is_file():
        exe=json.loads((Path.home()/'.wingtip/install.json').read_text(encoding='utf-8-sig'))['exe']
    return exe

def version():
    return subprocess.check_output([cli(),'--version'],stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW).decode().strip()

def dump(path,obj):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.'+uuid.uuid4().hex+'.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,indent=1),encoding='utf-8')
    for n in range(10):
        try: os.replace(tmp,path);return
        except PermissionError: time.sleep(.07)
    os.replace(tmp,path)

def load(file):
    return json.loads(Path(file).read_text(encoding='utf-8-sig'))

def sha(x):
    return hashlib.sha256(x if isinstance(x,bytes) else x.encode()).hexdigest()

def run(prompt,fixtures=None,watch=None,simulate=False):
    start=time.time()
    with tempfile.TemporaryDirectory(prefix='wt-lift-') as d:
        if fixtures:
            for name,body in fixtures.items():
                assert Path(name).name==name
                (Path(d)/name).write_text(body,encoding='utf-8')
        cmd=[cli(),*FLAGS,'-C',d,'-'] if not simulate else [sys.executable,'-c','import time;time.sleep(1.4);print(\'{"type":"turn.completed","usage":{}}\')']
        p=subprocess.Popen(cmd,cwd=d,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW)
        if watch: watch(p.pid)
        timeout=False
        try: stdout,stderr=p.communicate(prompt.encode(),timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            timeout=True;p.kill();stdout,stderr=p.communicate()
        rec={'started':start,'elapsed':round(time.time()-start,3),'end':time.time(),'prompt_sha256':sha(prompt),
             'model':MODEL,'effort':EFFORT,'exit':p.returncode,'tools':[],'usage':{},'answer':'','thread':None}
        completed=False
        causes=[]
        for row in stdout.decode('utf-8','replace').splitlines():
            try: m=json.loads(row)
            except ValueError: continue
            kind=m.get('type','')
            if kind=='thread.started':rec['thread']=m.get('thread_id')
            if kind=='turn.completed':rec['usage']=m.get('usage') or {};completed=True
            if kind in ('turn.failed','error'):causes.append(str(m.get('error') or m.get('message','')))
            if kind!='item.completed':continue
            obj=m.get('item',{})
            if obj.get('type')=='agent_message' and obj.get('phase') in ('final_answer',None):rec['answer']=obj['text']
            elif obj.get('type') not in ('reasoning','error','agent_message','todo_list','plan'):
                rec['tools'].append([obj.get('type'),obj.get('exit_code')])
        if timeout:rec['status']='timeout'
        elif not completed:
            detail=(' '.join(causes)+' '+stderr.decode('utf-8','replace')).lower()
            rec['status']='transport'
            rec['cause']=next((x for x in ['usage limit','rate limit','quota','429','401','403','not supported','unavailable','502','503','504','timed out','connection','stream','database'] if x in detail),'no completed turn')
        elif not fixtures and rec['tools']:rec['status']='tool_violation'
        else:rec['status']='ok'
        return rec
if __name__=='__main__':
    p=sys.stdin.read()
    print(version(),flush=True)
    print(json.dumps(run(p),ensure_ascii=False))
