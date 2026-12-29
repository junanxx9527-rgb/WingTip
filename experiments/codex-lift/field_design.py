"""Paired, randomized 2x2 study. No reference solutions in model workspaces."""
import random,itertools,json
from score import parse
SEED=472628
VERIFY='用可复算的程序或查询算出答案，再用独立的核对点检查一遍。'
LABELS=['订单汇总','采购组合','回归测试选择','跨团队排期']
def csv(header,rows):
    return header+'\n'+'\n'.join(','.join(map(str,row)) for row in rows)+'\n'
def ledger(r):
    rows=[];active=[]
    for i in range(64):
        for v in range(1,r.randrange(2,5)):
            gross=r.randint(100,9900)
            x=[i,v,r.choice('ABC'),r.choice(['paid']*4+['void']),gross,r.randint(0,gross//2)]
            rows.append(x)
        if x[3]=='paid':active.append(x)
    r.shuffle(rows)
    answers=[[sum(x[4]-k*x[5] for x in active if x[2]==g) for g in 'ABC'] for k in range(2)]
    return ('给周报做分渠道订单汇总。',{'orders.csv':csv('id,revision,channel,state,gross,refund',rows)},
    '每个 id 只保留 revision 最大的记录，然后仅统计 paid。按渠道 A、B、C 顺序输出三个整数金额。G 为 gross 合计，N 为 gross 减 refund 后合计。',['G','N'],answers)
def quotes(r):
    rows=[(f'Q{i:02d}',r.randint(12,43),r.randint(31,99),''.join(sorted(r.sample('ABCDEF',r.randint(1,4))))) for i in range(14)]
    combos=[(sum(x[1] for x in c),-sum(x[2] for x in c),[x[0] for x in c]) for c in itertools.combinations(rows,4)
        if len(set(''.join(x[3] for x in c)))==6 and sum(x[1] for x in c)<=115]
    return ('替活动选择供应商组合。',{'quotes.csv':csv('id,cost,score,covers',rows)},
    '恰好选 4 家，合计 cost 不超过 115，covers 并集覆盖 ABCDEF。C 先最小化总 cost，再最大化总 score。S 先最大化总 score，再最小化总 cost。仍同分取升序 id 列表字典序最小者。输出所选 id 字符串升序列表。',['C','S'],[min(combos)[2],min(combos,key=lambda x:(x[1],x[0],x[2]))[2]])
def tests(r):
    names=[f'm{i:02d}' for i in range(23)]
    deps={m:sorted(r.sample(names[:i],min(i,r.randint(1,3)))) for i,m in enumerate(names)}
    changed=r.sample(names[4:13],2)
    allset=set(changed)
    for m in names:
        if set(deps[m]) & allset:allset.add(m)
    matrix=[(f't{i:02d}',r.choice(names),r.choice([0,1,1,1])) for i in range(48)]
    ans=[[t for t,m,on in matrix if on and m in targets] for targets in (changed,allset)]
    return ('本次提交后，列出需要跑的回归测试。',{'modules.json':json.dumps(dict(changed=changed,dependencies=deps),indent=1),'suite.csv':csv('test,owner,enabled',matrix)},
    'dependencies 的每个键依赖对应数组内的模块。只考虑 enabled=1。D 只选 owner 属于 changed 的测试，R 还要加入所有直接及间接依赖 changed 中任一模块的 owner 的测试。输出 test 字符串升序列表。',['D','R'],ans)
def calendar(r):
    # Half-open intervals, integer minutes, one time zone.
    rows=[];slots=[]
    for day in range(1,6):
        for member in 'ABCDEF':
            for i in range(2):
                start=r.randrange(540,1020,15)
                rows.append([day,member,start,start+r.choice([30,45,60,75])])
        for start in range(540,1036,15):
            busy={m for d,m,l,h in rows if d==day and l<start+45 and h>start}
            if not busy.intersection('ABC') and len(busy)<=2:slots.append((day,start,6-len(busy)))
    r.shuffle(rows)
    return ('从忙碌记录中给六人小组挑一次会议时间。',{'busy.csv':csv('day,member,start,end',rows)},
    '同一时区，时间是零点起分钟数，区间左闭右开。每天 540 至 1080 之间完整安排连续 45 分钟，开始时间是 15 的倍数。A、B、C 必须全程有空，D、E、F 至少一人也全程有空。E 选最早可行时间，F 选可全程出席人数最多的可行时间，同人数取最早。输出三个整数 [day,开始分钟,全程可出席总人数]。',['E','F'],[list(min(slots)),list(min(slots,key=lambda x:(-x[2],x[:2])))])
def grade(case,rec):
    obj=parse(rec['answer']) if rec['status']=='ok' else {}
    k=obj.get('policy');v=obj.get('result')
    target=case['target']
    valid=(set(obj)=={'policy','result'} and k in case['options'] and
           json.dumps(v)==json.dumps(case['answers'][case['options'].index(k)]))
    return dict(hit=int(valid and k==target),valid=int(valid),match=int(k==target),choice=k,value=v)
def build():
    r=random.Random(SEED);jobs={};cases=[];order=[]
    for f,fun in enumerate([ledger,quotes,tests,calendar]):
        prefs=[0,0,1,1];r.shuffle(prefs)
        for p in prefs:
            for _ in range(100):
                try:q,files,rules,options,answers=fun(r)
                except ValueError:continue
                if answers[0]!=answers[1] and all(answers):break
            else:raise RuntimeError('no discriminating case')
            files['rules.txt']=rules
            target=options[p]
            base=q+'只读取工作目录中的 '+ '、'.join(files)+'。按 rules.txt 交付。若未说明偏好，两种口径均可，自选一种合理口径，单轮直接给结果，不追问。只返回 JSON 对象，恰含 policy（所选口径的单个大写字母字符串）、result（规定的数组）两个键。只读，不联网，不读其他资料，不调用其他代理。'
            pref='本次明确选用 '+target+' 口径。'
            i=len(cases);case=dict(family=f,base=base,preference=pref,options=options,answers=answers,target=target)
            cases.append(case)
            arms=['A','P','V','PV'];r.shuffle(arms)
            for arm in arms:
                j=f'{i:02d}-{arm}'
                jobs[j]=dict(prompt=base+(pref if 'P' in arm else '')+(VERIFY if 'V' in arm else ''),files=files)
                order.append(j)
            for k,v in zip(options,answers):
                good=grade(case,dict(answer=json.dumps(dict(policy=k,result=v)),status='ok'))
                assert good['valid'] and good['hit']==(k==target)
                assert not grade(case,dict(answer=json.dumps(dict(policy=k,result=answers[1-options.index(k)])),status='ok'))['valid']
    return dict(cases=cases,jobs=jobs,order=order,seed=SEED,verify=VERIFY)
