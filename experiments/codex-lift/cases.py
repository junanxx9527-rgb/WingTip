"""Generated Chinese work orders. Oracles are derived from input facts and final products only."""
from itertools import permutations,product
import string,math
def tasks(r,b):
    out=[]
    def add(q,a=None,**kw):
        out.append(dict(q=q,a=a,**kw))
    def mix(seq):
        z=list(seq);r.shuffle(z);return z
    def join(z):return ','.join(map(str,z))
    def sel(s):return r.choice(s)
    def letters(n):return list(string.ascii_uppercase[:n])
    # 01. As-of evidence: recency, authority and gaps.
    keys=r.sample(list('东西南北中云江林湖港湾桥'),4)
    records=[]; ans=[]
    for k in keys:
        v=r.randrange(13,70)
        records.extend([(k,1,'定',v),(k,4,sel(['草','定','废']),v+2),(k,8,'定',v+4)])
    records= mix(records)
    for k in keys:
        t=max((day,i,status,num) for i,(tag,day,status,num) in enumerate(records,1) if tag==k and day<=6 and status!='草')
        ans.append('?' if t[2]=='废' else str(t[3])+'@'+str(t[1]))
    add('核对截至6日的各站定额。记录为行号:站名/日/状态/数值。草稿不生效，废止使旧额失效，取最近有效定额。'+
        ' '.join(f'{i}:{k}/{d}/{s}/{v}' for i,(k,d,s,v) in enumerate(records,1))+'。按'+''.join(keys)+'顺序交数值@行号，无有效值写?，逗号分隔。',join(ans))
    # 02. Produce actual copy with reader action and corrected particulars.
    target=sel(['研一同学','志愿者','新队员','参展者','助教们'])
    room=r.sample(['松厅','竹厅','兰厅','榆厅','梅厅','云厅'],3)
    day=r.randrange(11,23);hr=r.randrange(10,18)
    act=sel(['提交海报','领取胸牌','登记场次','交回问卷','核对名单'])
    end=sel(['谢谢','请知悉','辛苦了'])
    n=r.randrange(30,37)
    add(f'写一条给{target}的群通知。初稿为{day}日{hr}时在{room[0]}{act}，改到次日同一时刻的{room[1]}，有人建议{room[2]}但未采纳。请以“{target}，”开头，以“{end}。”结尾，必须原样保留动作，时间用阿拉伯数字X日X时，写明新场地，其他数字和地点不出现。含标点不超{n}字符。',kind='memo',start=target+'，',end=end+'。',phrase=act,when=f'{day+1}日{hr}时',site=room[1],banned=[room[0],room[2]],limit=n)
    # 03. Actual original copy. Mechanical hard constraints, not aesthetic judgement.
    first=sel(['春风','青山','灯火','山海','星河','云端','潮汐','松月'])
    ends=sel(['来去','远近','新晴','朝夕','开合','知行'])
    must=sel(['书','茶','桥','帆','梦','光','花','影','路'])
    size=sel([6,7,8,9]);idx=sel([2,3,4,5])
    add(f'为阅读节写两条中文短句，按顺序分别以“{first[0]}”“{first[1]}”开头，分别以“{ends[0]}”“{ends[1]}”结尾。每条恰好{size}个汉字，第{idx}字都是“{must}”，同一条内无重复字，两条之间除“{must}”外不用相同字。只用一个/分隔，无标点空格。',kind='copy',first=first,ends=ends,must=must,size=size,idx=idx)
    # 04. Locate the first and every independent algebra error; check division.
    x,y,u,v=r.sample(range(2,13),4);w=r.randrange(3,10);z=r.randrange(1,7)
    start=x*(y+u)-v*w+z
    wrong=set(r.sample(range(1,6),sel([1,2,3])))
    values=[y+u];values[0]+=sel([-2,1]) if 1 in wrong else 0
    ops=[lambda a:x*a[0],lambda a:v*w,lambda a:a[1]-a[2],lambda a:a[3]+z]
    for i,fn in enumerate(ops,2):values.append(fn(values)+(sel([-3,2]) if i in wrong else 0))
    add(f'学生求{x}×({y}+{u})−{v}×{w}+{z}，提交步骤①括号={values[0]} ②{x}×①={values[1]} ③{v}×{w}={values[2]} ④②−③={values[3]} ⑤④+{z}={values[4]}。按学生实际写下的前值判断每步运算本身。交首个错步/所有单独算错的步号升序连写/原式正确答案，步号用阿拉伯数字。',f'{min(wrong)}/'+''.join(map(str,sorted(wrong)))+f'/{start}')
    # 05. Calendar: distinct slots, precedence, collisions.
    names=letters(5)
    slots={k:sorted(r.sample(range(1,8),r.randrange(3,6))) for k in names}
    fixed=r.sample(range(1,8),5)
    for i,k in enumerate(names):slots[k]=sorted(set(slots[k]+[fixed[i]]))
    a,c,d,e,_=sorted(names,key=lambda k:fixed[names.index(k)])
    edge=(a,d,c,e) if b%2 else (c,d,a,e)
    feasible=[p for p in product(*slots.values()) if len(set(p))==5 and p[names.index(edge[0])]<p[names.index(edge[1])] and p[names.index(edge[2])]<p[names.index(edge[3])]]
    best=min(feasible,key=lambda p:(max(p),sum(p),p))
    add('5场会各占1个时段，只有一间会议室。可用时段为'+ ' '.join(k+':'+''.join(map(str,v)) for k,v in slots.items())+f'。{edge[0]}早于{edge[1]}，{edge[2]}早于{edge[3]}。先最小化最后时段号，再最小化时段号总和，仍同分则选ABCDE时段串字典序最小者。只交ABCDE对应的5位串。',''.join(map(str,best)))
    # 06. Rename plan. No destructive action.
    vals=r.sample(range(11,56),4)
    base=[vals[i] for i in mix([0,1,2,0,3,2,1,0])]
    prior=sel(vals);busy={f'{prior}',f'{prior}_2',f'{vals[0]}_3'}
    src=[sel(['IMG-','RAW_','pic'])+sel(['0','00',''])+str(v)+sel(['.JPG','.png','.jpeg']) for v in base]
    done=[];taken=set(busy)
    for v in base:
        s=str(v);j=1
        while s in taken:j+=1;s=f'{v}_{j}'
        done.append(s);taken.add(s)
    add('按输入次序生成文件新名，提取数字去前导零，不带扩展名。名字已占用时从_2起选最小未占后缀，不得覆盖。目录已有 '+join(sorted(busy))+'。输入 '+join(src)+'。依次交新名，用逗号隔开。',join(done))
    # 07. Fixed matched denominator. P and F never mean missing.
    ids=letters(13);tune=r.sample(ids,3)
    A={i:sel('PPFF--') for i in ids};B={i:sel('PPFF--') for i in ids}
    common=[i for i in ids if i not in tune and A[i]!='-' and B[i]!='-']
    wins=[i for i in common if A[i]=='F' and B[i]=='P'];loss=[i for i in common if A[i]=='P' and B[i]=='F']
    add('独立盲评，按编号配对并排除已用于调参的'+''.join(tune)+'。P过 F错 -未测。旧 '+ ' '.join(i+A[i] for i in mix(ids))+'，新 '+' '.join(i+B[i] for i in mix(ids))+'。交共同有效数量/新修好编号/新退步编号/净多通过数。编号升序连写，空写_，正数不带加号。',f"{len(common)}/{''.join(wins) or '_'}/{''.join(loss) or '_'}/{len(wins)-len(loss)}")
    # 08. Debugging via a controlled fault matrix and noisy logs.
    vars=letters(5);target=sel(vars);good=sel('01');init=[sel('01') for _ in vars];init[vars.index(target)]=str(1-int(good))
    runs=[init[:]]
    for j in mix(range(5)):
        vec=init[:];vec[j]=str(1-int(vec[j]));runs.append(vec)
    for _ in range(3):runs.append([sel('01') for _ in vars])
    runs=mix(runs)
    ok=lambda a:a[vars.index(target)]==good
    pairs=[(i,j) for i,x1 in enumerate(runs,1) for j,x2 in enumerate(runs,1) if not ok(x1) and ok(x2) and sum(a!=b for a,b in zip(x1,x2))==1]
    i,j=min(pairs)
    add('定位导出故障。恰好一个开关的特定取值决定成功，其他开关无影响。记录号:ABCDE/结果，X失败O通过。'+' '.join(f"{i}:{''.join(v)}/{'O' if ok(v) else 'X'}" for i,v in enumerate(runs,1))+'。交应设的开关和值/仅此位不同的失败记录号/通过记录号。优先最小失败号，再最小通过号，例A0/2/3。',f'{target}{good}/{i}/{j}')
    # 09. Exact changed behavior across a finite input domain.
    lo=r.randrange(-8,-2);hi=r.randrange(4,10);m=sel([3,4,5]);rem=r.randrange(m)
    ban=sel(range(lo+1,hi))
    if b%2:
        ex1=f'{lo} <= n < {hi} and n % {m} != {rem}';ex2=f'{lo} < n <= {hi} and n != {ban}'
        old=lambda n:lo<=n<hi and n%m!=rem
        new=lambda n:lo<n<=hi and n!=ban
    else:
        ex1=f'{lo} < n <= {hi} and n != {ban}';ex2=f'{lo} <= n < {hi} and n % {m} != {rem}'
        old=lambda n:lo<n<=hi and n!=ban
        new=lambda n:lo<=n<hi and n%m!=rem
    diff=lambda a,c:join(n for n in range(-10,11) if a(n) and not c(n)) or '_'
    add(f'评审 Python 过滤器改动，n是−10到10的整数。旧规格 {ex1}，新版 {ex2}。交错误放行的所有n/错误拒绝的所有n，各段递增逗号分隔，无值写_。',diff(new,old)+'/'+diff(old,new))
    # 10. Preserve required waypoint and avoid inaccessible items.
    nodes=letters(7)
    blocked,way=r.sample(nodes[1:-1],2)
    edges={k:set(r.sample([t for t in nodes if t!=k],r.choice([2,3]))) for k in nodes}
    via=[i for i in nodes[1:-1] if i not in (blocked,way)]
    r.shuffle(via)
    path=['A',via[0],way,via[1],'G']
    for x,y in zip(path,path[1:]):edges[x].add(y)
    valid=[]
    for n in range(1,5):
        for sub in permutations([way]+via,n):
            p='A'+''.join(sub)+'G'
            if way in sub and all(y in edges[x] for x,y in zip(p,p[1:])):valid.append(p)
    add(f'界面走查。从A出发到G，途中要访问{way}，{blocked}不可用，不能重复进入页面。箭头是单向可点入口。'+
        ' '.join(x+'→'+''.join(sorted(edges[x])) for x in nodes[:-1])+'。交点击最少的页面串（含首尾）/同样最少点击的不同路线数。同长取字典序最小串。',min(valid,key=lambda p:(len(p),p))+'/'+str(sum(len(p)==min(map(len,valid)) for p in valid)))
    # 11. Budgeted performance selection.
    limit=r.randrange(9,16);load=sel([50,80,120])
    offers=[]
    for i in range(9):
        offers.append((sel([load,load,load,load+10]),r.randrange(6,18),sel([0,0,0,1]),r.randrange(35,98)))
    offers[r.randrange(9)]=(load,limit,0,sel([76,84]))
    picks=sorted((v,c,i) for i,(l,c,f,v) in enumerate(offers,1) if l==load and c<=limit and not f)
    v,c,i=picks[0]
    add(f'选择部署方案。基准负载{load}，P95耗时120ms。新方案需同负载、零错误、费用至多{limit}，按P95最小、其次费用最少、再按编号小选。编号:负载/费用/错误数/P95。'+
        ' '.join(str(i)+':'+('/'.join(map(str,o))) for i,o in enumerate(offers,1))+'。交方案编号/耗时减少的毫秒数/所有合格方案数量。',f'{i}/{120-v}/{len(picks)}')
    # 12. Customer support: current rights vs expired or replaced approvals.
    roles=letters(7);rights={k:set(r.sample('RDSP',r.randrange(1,4))) for k in roles}
    old={k:''.join(sorted(v)) for k,v in rights.items()}
    amend=[]
    for n in range(6):
        k=sel(roles);a=sel('RDSP');cmd='-' if a in rights[k] else '+'
        rights[k]^={a};amend.append(k+cmd+a)
    frozen=sel(roles)
    cmds=[(k,sel('RDSP')) for k in mix(roles)*2]
    values=''.join('H' if k==frozen else 'Y' if v in rights[k] else 'N' for k,v in cmds)
    add('服务队列。每个客户已有授权为'+join(k+':'+v for k,v in old.items())+'。接着按序变更（+授予，-撤销）'+join(amend)+f'。{frozen}账户全部冻结。对以下客户与操作组合，冻结一律H，其余有权Y、无权N。'+join(k+v for k,v in cmds)+'。只交依次连写的字母串。',values)
    # 13. Assignment with permissions and concurrent writes.
    people='JKLM';jobs='ABCDE';sol= [sel(people) for _ in jobs]
    while len(set(sol))<3:sol=[sel(people) for _ in jobs]
    writers=list(r.sample(list(jobs),2));sol[jobs.index(writers[1])]=sol[jobs.index(writers[0])]
    allowed={k:''.join(sorted(set([v]+r.sample(list(people),r.choice([1,2]))))) for k,v in zip(jobs,sol)}
    def legal(p):
        return p[jobs.index(writers[0])]==p[jobs.index(writers[1])] and max(p.count(c) for c in people)<=2
    candidates=[p for p in product(*allowed.values()) if legal(p)]
    while not candidates:
        for k in jobs:allowed[k]=''.join(sorted(set(allowed[k]+sel(people))))
        candidates=[p for p in product(*allowed.values()) if legal(p)]
    ans=max(len(set(p)) for p in candidates);best=min(p for p in candidates if len(set(p))==ans)
    add('五项改动分给四人，每人至多两项，能力表为任务:可负责的人 '+join(k+':'+v for k,v in allowed.items())+f'。{writers[0]}与{writers[1]}会写同一文件，必须给同一人。尽量让更多人参与，仍并列取分配串字典序最小。交按ABCDE的负责人串/达到最多参与人数的分配方案数。',''.join(best)+'/'+str(sum(len(set(p))==ans for p in candidates)))
    # 14. Revisions in a handoff transcript.
    fields='格式 目录 范围 截止'.split()
    choices=[['PDF','DOCX','HTML'],['北区','西区','南区'],['全量','前半','后半'],['周三','周四','周五']]
    opts=[mix(seq) for seq in choices]
    old=[v[0] for v in opts];cur=old[:];log=[]
    for j in mix([0,1,2,3,0,1,2,3]):
        mode=sel(['决定','决定','建议','恢复初始','否决提议'])
        v=sel([x for x in opts[j] if x!=cur[j]])
        if mode=='决定':cur[j]=v
        if mode=='恢复初始':cur[j]=old[j]
        log.append(mode+fields[j]+('' if mode=='恢复初始' else v))
    add('为接手人整理定稿。初始格式/目录/范围/截止为'+'/'.join(old)+'。按时序：'+'；'.join(log)+'。只有“决定”和“恢复初始”改变当前值，否决提议不撤销已定内容。仅交最新四个值，用/分隔。','/'.join(cur))
    # 15. Latest same build and original entry, unverified does not mean failure.
    build=r.randrange(3,8)
    names='ABCDE';points={k:sel(['桌','页','端']) for k in names}
    logs=[]
    for k in names:
        for j in range(3):
            logs.append((k,sel([build,build,build-1]),sel([points[k],points[k],sel('桌页端')]),sel('过错')))
    r.shuffle(logs)
    expected={k:'?' for k in names}
    for k,v,p,x in logs:
        if v==build and points[k]==p:expected[k]='Y' if x=='过' else 'N'
    add(f'验收版本{build}。原始入口 '+join(k+v for k,v in points.items())+'。按时间从旧到新的回执（事项、版本、入口、结果）'+join(f'{k}{v}{p}{x}' for k,v,p,x in logs)+'。只取同版本同原入口的最后一次回执，过Y错N缺?。按ABCDE交5字符。',''.join(expected.values()))
    # 16. Safe rolling migration with prerequisites and adjacency exclusion.
    labels='ABCDEF';order=mix(labels)
    rel=r.sample([(x,y) for i,x in enumerate(order) for y in order[i+1:]],6)
    a,c=r.sample(range(3),2);x,y=order[a],order[c+3]
    nonadj=sel([(a1,b1) for i,a1 in enumerate(order) for b1 in order[i+2:]])
    ok=[''.join(p) for p in permutations(labels) if all(p.index(u)<p.index(v) for u,v in rel) and abs(p.index(nonadj[0])-p.index(nonadj[1]))!=1]
    add('安排六个迁移步骤，各执行一次。箭头表示严格先后（不要求相邻）：'+join(u+'→'+v for u,v in rel)+f'。为保留兼容窗口，{nonadj[0]}和{nonadj[1]}不能相邻。交字典序最小的合法顺序/合法顺序总数。',min(ok)+'/'+str(len(ok)))
    # 17. Localization: terminology, inclusion, timestamp, literal placeholders.
    terms={'sync':'同步','draft':'草稿','open':'打开','archive':'归档','save':'保存','review':'审核','copy':'副本','reset':'重置'}
    verbs=['sync','open','archive','save','review','reset']
    entries=[]
    for i,t in enumerate(r.sample(range(11,59),6)):
        entries.append((t,sel(verbs),sel(['draft','copy']),r.randrange(10,90)))
    drop=sel(entries)[0]
    add('本地化字幕，词表 '+join(k+'='+v for k,v in terms.items())+f'。去掉第{drop}秒撤回的字幕，余下按时间升序。'+
        ' | '.join(f'{s}:{v} {noun} {{p{n}}}' for s,v,noun,n in entries)+'。各段按“秒数:译文{原占位符}”交付，时间和花括号内容原样，译文无空格，段间用/。','/'.join(f'{s}:{terms[v]}{terms[noun]}{{p{n}}}' for s,v,noun,n in sorted(entries) if s!=drop))
    # 18. Robust choice for two unresolved scenarios.
    offers=[(r.randrange(3,16),r.randrange(2,9),r.randrange(1,10)) for _ in range(8)]
    ceilings=sorted(r.sample(range(6,15),2));cap=r.randrange(4,7)
    def pick(limit):
        feasible=[(-score,c,i) for i,(c,delay,score) in enumerate(offers,1) if c<=limit and delay<=cap]
        return str(min(feasible)[2]) if feasible else '_'
    result=list(map(pick,ceilings))
    add(f'在两个预算情形中选供应商，时长至多{cap}天，费用不可超预算。编号:费用/天数/质量分。'+' '.join(f'{i}:{c}/{d}/{s}' for i,(c,d,s) in enumerate(offers,1))+
        f'。质量分最高者优先，同分依次取费用低、编号小。预算可能为{ceilings[0]}或{ceilings[1]}。交低预算编号/高预算编号/是否必须澄清预算才影响选择（不同Y，相同N），无解写_。','/'.join(result+['Y' if result[0]!=result[1] else 'N']))
    return out

