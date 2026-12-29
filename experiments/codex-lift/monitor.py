"""Offline viewer and controls. Closing this window never kills the study."""
import os,sys,time,subprocess,ctypes
from pathlib import Path
from worker import HERE,CONTROL,STATE,ROOT,mode,dump,load
from ctypes import wintypes
def alive(pid):
    if not pid:return False
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    kernel.OpenProcess.restype=wintypes.HANDLE
    h=kernel.OpenProcess(0x100000,False,pid)
    if not h:return False
    try:return kernel.WaitForSingleObject(wintypes.HANDLE(h),0)==258
    finally:kernel.CloseHandle(wintypes.HANDLE(h))
def read():
    return load(STATE) if STATE.exists() else {}
def send(action):
    s=read()
    if s.get('stage')=='完成':return
    dump(CONTROL,{'request':action,'at':time.time()})
    if action=='run' and not alive(s.get('pid')):
        args=[x for x in sys.argv if x in ('--simulate','--field')]
        entry='field_worker.py' if '--field' in args else 'worker.py'
        subprocess.Popen([sys.executable,'-B','-X','utf8',str(HERE/entry),*args],cwd=HERE,
            stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW|subprocess.CREATE_NEW_PROCESS_GROUP)
def gui():
    import tkinter as tk
    from tkinter import ttk
    win=tk.Tk();win.title('Wingtip · 技巧对照实验');win.geometry('770x670');win.minsize(660,610);win.configure(bg='#f4f7fc')
    def label(size,fg='#153353',bold=False):
        l=tk.Label(win,bg='#f4f7fc',fg=fg,anchor='w',justify='left',font=('Microsoft YaHei UI',size,'bold' if bold else 'normal'))
        l.pack(fill='x',padx=25,pady=4);return l
    title=label(17,bold=True)
    title['text']='Wingtip   /   '+{'main':'跨任务对照','field':'工具实作对照','selftest':'控制自检'}[ROOT.name]
    status=label(14,'#134bad',True)
    progress=ttk.Progressbar(win,maximum=100);progress.pack(fill='x',padx=25,pady=8)
    times=label(11);current=label(11);current['height']=4
    row=tk.Frame(win,bg='#f4f7fc');row.pack(fill='x',padx=25,pady=6)
    def click(action):
        send(action);update(False)
    for name,action in [('开始 / 继续','run'),('暂停','pause'),('停止','stop'),('查看回执','folder')]:
        tk.Button(row,text=name,command=lambda x=action:os.startfile(ROOT) if x=='folder' else click(x),font=('Microsoft YaHei UI',11),padx=11,pady=4,bg='white').pack(side='left',padx=(0,9))
    notice=label(11,'#4b5a72');notice['text']='暂停或停止会等当前会话结束。关闭窗口不影响后台，重开可接续。'
    error=label(11,'#a32b26');error.configure(wraplength=680)
    history=label(11)
    def update(schedule=True):
        try:
            s=read();stage=s.get('stage','尚未启动');now=time.time();beat=int(now-s.get('at',now));last=int(now-s.get('last',now))
            if s and stage not in ('完成','已停止','异常停止','等待恢复'):
                if not alive(s['pid']):stage='工作进程已退出'
                elif beat>12:stage='心跳中断，等待检查'
                elif last>390 and '暂停' not in stage:stage='长时间没有完成新任务'
            n=s.get('done',0);alln=s.get('total',0);pct=100*n/max(1,alln)
            status['text']=f'{stage}      {n} / {alln} 次会话      {pct:.1f}%'
            progress['value']=pct
            times['text']=f'上次心跳  {beat} 秒前      上次进展  {last} 秒前      请求  '+{'run':'继续','pause':'暂停','stop':'停止'}.get(mode(),'-')
            current['text']='当前会话\n'+'\n'.join(f"{k}    已运行 {int(now-v['start'])} 秒    PID {v['pid'] or '启动中'}" for k,v in s.get('running',{}).items())
            history['text']='最近回执\n'+'\n'.join(s.get('recent',[])[-6:])
            error['text']=s.get('error') or ''
        except Exception as ex:error['text']=str(ex)
        if schedule:win.after(1000,update)
    update();win.mainloop()
if __name__=='__main__':
    if '--start' in sys.argv:send('run')
    if '--headless' not in sys.argv:gui()
