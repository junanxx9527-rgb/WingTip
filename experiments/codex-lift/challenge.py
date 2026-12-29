"""Second task for each family. Each block has 9 of each difficulty, in complementary pairs."""
from itertools import permutations,product,combinations
from collections import Counter,defaultdict
import random,math
def replace(out,b):
    r=random.Random(8391237+b*131)
    def pick(s):return r.choice(s)
    def mix(s):return r.sample(list(s),len(s))
    def join(z):return ','.join(map(str,z))
    def ids(z):return ''.join(sorted(z)) or '_'
    def rnd(n):return r.randrange(1,n+1)
    def setcase(i,q,a=None,**kw):
        if i-1 in harder:out[i-1]=dict(q=q,a=a,**kw,level='复杂')
    paired=random.Random(7854+b//2).sample(range(18),9)
    harder=set(paired) if b%2==0 else set(range(18))-set(paired)
    for x in out:x['level']='常规'
    # 1. Combine withdrawals and authority levels.
    rows=[(k,t,rnd(3),pick('++-?')) for k in 'ABCDE' for t in range(1,6)]
    r.shuffle(rows)
    res=[]
    for k in 'ABCDE':
        active=[(priority,t,i,s) for i,(x,t,priority,s) in enumerate(rows,1) if x==k and t<=4 and s!='?']
        if not active:res.append('_');continue
        _,_,i,s=max(active);res.append(s+str(i))
    setcase(1,'核查5个主张。第1条起依次为 '+join(k+str(t)+str(p)+s for k,t,p,s in rows)+'。每条=主张字母、日期、权威级、结论(+支持 -反驳 ?无结论)。仅限第4日及以前，先剔除无结论，再取权威级数字最大者，同级取日期最新。交ABCDE各自的正负号紧跟原记录序号；缺写_，逗号隔开。',join(res))
    # 2. Notification with edits, obligatory literal text and character constraints.
    actor=pick(['参赛同学','全体领队','报名同学','选手们'])
    places=r.sample(['青馆','北厅','新楼','南馆','东厅'],3)
    act=pick(['签到','核验','报到','取件']);end=pick(['请准时','勿迟到','谢谢'])
    day=r.randrange(11,26);now=pick([9,11,13,16,19])
    required=pick(['凭学生证','带原件','凭票','带校卡'])
    n=len(actor)+len(end)+len(act)+len(required)+len(str(day))+len(str(now))+11
    setcase(2,f'起草群通知。原定{day}日{now}时在{places[0]}{act}，先顺延两天改到{places[1]}，最终比第二版提前一天且晚一小时、改在{places[2]}。只交一行，开头“{actor}，”，结尾“{end}。”，含原样短语“{required}”和“{act}”，写最终场所和X日X时（阿拉伯数字，不补零），不要其他数字、地点。总长恰好{n}字符含标点，不用空格。',kind='memo',start=actor+'，',end=end+'。',phrase=act,when=f'{day+1}日{now+1}时',site=places[2],banned=places[:2],limit=n,exact=True,required=required)
    # 3. Constrained microcopy with a linked initial/final and central position.
    first=pick(['书香','山水','春风','星河']);ends=pick(['夜明','远方','长空','未来'])
    m=pick(['诗','画','光','雨','梦','桥']);n=pick([7,8,9]);p=r.randrange(3,n-1)
    banned=pick(['的了在和','与你我他','一二三四'])
    setcase(3,f'写两句书店橱窗文案，各{n}个汉字，首字依次为{first}，末字依次为{ends}。两句从右往左数第{p}字均为{m}，每句内部没有重复字，两句除{m}以外不能用相同字。禁用这四个字：{banned}。两句用一个/相隔，不加标点空格。',kind='copy',first=first,ends=ends,must=m,size=n,idx=n-p+1,forbid=banned)
    # 4. Independent vs propagated spreadsheet errors.
    vals=[rnd(31) for _ in range(4)]
    intended=[];written=[];equations=[]
    err=set(r.sample(range(8),3))
    for i in range(8):
        a=i+3;c=r.randrange(i+3);op=pick('+-')
        def fn(z):return z[a]+(z[c] if op=='+' else -z[c])
        intended.append(fn(vals+intended));written.append(fn(vals+written)+(pick([-4,-2,1,3]) if i in err else 0))
        equations.append(f'{chr(69+i)}={chr(65+a)}{op}{chr(65+c)}={written[-1]}')
    setcase(4,'辅导学生核算表格。A到D分别为'+join(vals)+'。后续 '+join(equations)+'。交直接算错的格名（按学生引用格实际填写的值判）/仅因前错传播而与正确值不同的格名/全部修正后的L。各段格名按字母序连写，空写_。',ids(chr(69+i) for i in err)+'/'+ids(chr(69+i) for i in range(8) if i not in err and written[i]!=intended[i])+'/'+str(intended[-1]))
    # 5. Production planning, two machines, due dates, wait time, optimal order.
    data=[(rnd(5),rnd(6),rnd(14)+7) for _ in range(5)]
    def simulate(seq):
        t=u=late=0
        for k in seq:
            x,y,d=data[k];t+=x;u=max(u,t)+y;late+=max(0,u-d)
        return late,u,''.join(chr(k+65) for k in seq)
    a,z,o=min(simulate(seq) for seq in permutations(range(5)))
    setcase(5,'印刷排程。每单先排版再打印，两个工位各一次处理一单，彼此可并行。两工位采用同一顺序，从0尽早开始。各单排版/打印/交期 '+join(chr(65+i)+':%d/%d/%d'%x for i,x in enumerate(data))+'。最小化各单打印完成时间超过交期的正差之和，再最小化全部完成时刻，再取顺序字典序最小。交顺序串/总逾期/全部完成时刻。',f'{o}/{a}/{z}')
    # 6. Table cleaning with latest corrections, exact grouping.
    data=[(k,pick('XYZ'),rnd(12),rnd(29),pick('留留留删')) for k in mix('ABCDEFGHIJBCDFGIJ')]
    last={k:(u,n,p,s) for k,u,n,p,s in data};total=Counter()
    for u,n,p,s in last.values():
        if s=='留':total[u]+=n*p
    setcase(6,'合并台账，行是单号/组/数量/单价/状态。同一单号只认最后一行，若最后一行为删，整单剔除。'+join('%s/%s/%d/%d/%s'%x for x in data)+'。交X、Y、Z三组各自金额及存续订单数，四个整数用/隔开。','/'.join(map(str,[total[k] for k in 'XYZ']+[sum(s=='留' for _,_,_,s in last.values())])))
    # 7. Block-level leakage and separate denominators.
    groups=list('ABCDEFGH');leak=r.sample(groups,2)
    tests=[(g,i,pick('PPFF-'),pick('PPFF-')) for g in groups for i in range(1,4)]
    keep=[x for x in tests if x[0] not in leak and '-' not in x]
    gain=sum(o=='F' and n=='P' for g,i,o,n in keep);loss=sum(o=='P' and n=='F' for g,i,o,n in keep)
    setcase(7,'测评清单为组名+题号+旧新两次结果（P对F错-缺）：'+join('%s%d%s%s'%x for x in mix(tests))+f'。{leak[0]}2和{leak[1]}3用于调试，与它们同组的题也全部排除；其余只计两轮均有结果者。交有效题数/旧对数/新对数/由错变对数/由对变错数。',f"{len(keep)}/{sum(x[2]=='P' for x in keep)}/{sum(x[3]=='P' for x in keep)}/{gain}/{loss}")
    # 8. Debug trace state machine with last-write-wins cache.
    ops=[];state={k:0 for k in 'ABC'};cache={};wrong=[]
    for k in mix('ABCBACABCBACABCBACBCAB'):
        op=pick('WWRRI')
        if op=='W':state[k]=rnd(9);ops.append('W'+k+str(state[k]))
        elif op=='I':cache.pop(k,None);ops.append('I'+k)
        else:
            v=cache.setdefault(k,state[k]);ops.append('R'+k)
            if v!=state[k]:wrong.append(len(ops))
    setcase(8,'排查缓存过期。ABC底库初值都0，缓存空。W键数值只改底库，I键清除该键缓存，R键命中就返回缓存，未命中则读底库并缓存。事件从1编号 '+join(ops)+'。交所有读到过期值的事件编号升序逗号分隔，无则_；接一个/及最终缓存ABC的三位串，未缓存写x。',(join(wrong) or '_')+'/'+''.join(str(cache.get(k,'x')) for k in 'ABC'))
    # 9. Identify all changed outcomes, multiple branches and modulo wraparound.
    m=pick([5,6,7]);n=pick([3,4,5]);k=r.randrange(3,8);f=r.randrange(2,7)
    old=lambda i:(i*3+f)%m<3 and i%n!=1
    new=lambda i:(i*3+k)%m<=2 or i%n==0
    diff=lambda a,b:join(i for i in range(-9,16) if a(i) and not b(i)) or '_'
    setcase(9,f'Python评审。输入是-9到15的所有整数。旧规则 (3*i+{f})%{m}<3 and i%{n}!=1，新规则 (3*i+{k})%{m}<=2 or i%{n}==0。交由真变假列表/由假变真列表，各自从小到大，逗号分隔，无则_。',diff(old,new)+'/'+diff(new,old))
    # 10. Two user journeys through navigation with weighted effort.
    nodes='ABCDEFG'
    graph={k:{t:rnd(6) for t in r.sample([x for x in nodes if x!=k],3)} for k in nodes[:-1]}
    mid=pick('BCDEF');graph['A'][mid]=rnd(6);graph[mid]['G']=rnd(6)
    paths=[]
    for i in range(1,6):
        for s in permutations('BCDEF',i):
            path='A'+''.join(s)+'G'
            if mid in s and all(y in graph[x] for x,y in zip(path,path[1:])):
                paths.append((sum(graph[x][y] for x,y in zip(path,path[1:])),len(path),path))
    cost,_,best=min(paths)
    setcase(10,'设计最省操作的导航。每个页面后的字母数字对表示目标页面与点击代价，例如B3表示去B花3次。'+join(k+':'+''.join(t+str(v) for t,v in z.items()) for k,z in graph.items())+f'。A到G需经过{mid}且页面不重复。先选总代价最小，再选访问页面最少，再取字典序最小。交页面串/总代价。',f'{best}/{cost}')
    # 11. SLO-constrained selection using explicit nearest rank quantile.
    cost=[rnd(6)+4 for _ in range(4)]
    budget=max(8,min(cost));samples=[[rnd(90)+20 for _ in range(12)] for _ in cost]
    options=[(sorted(v)[10],sum(v),i) for i,v in enumerate(samples) if cost[i]<=budget]
    p,s,i=min(options)
    setcase(11,f'相同负载下挑部署方案，费用不超{budget}。各方案字母后是费用和12次延迟。'+' '.join(chr(65+i)+str(c)+':'+join(v) for i,(c,v) in enumerate(zip(cost,samples)))+'。P90取延迟升序第11项，先取P90最低，其次总延迟最低，再按字母序。交方案字母/P90/选中方案总延迟。',f'{chr(65+i)}/{p}/{s}')
    # 12. Simulated service desk state updates. No external side effects.
    cap=r.randrange(11,18);states={k:cap for k in 'ABC'};hold=set()
    commands=[];results=[]
    for i in range(18):
        k=pick('ABC');x=pick('!!++-----')
        if x=='!':hold^={k};commands.append('!'+k)
        else:
            n=rnd(9);commands.append(k+x+str(n))
            if k in hold:results.append('H')
            elif x=='-' and states[k]<n:results.append('N')
            else:
                states[k]+=n if x=='+' else -n
                results.append('Y')
    setcase(12,f'按序模拟配额审批。ABC初始各有{cap}点，均正常。!加字母切换该人冻结状态，不记结果。其余操作冻结一律H，否则扣减后会负数则N，其余Y。只有Y实际更改点数。'+join(commands)+'。交非切换操作的结果串/最终A,B,C点数。',''.join(results)+'/'+join(states.values()))
    # 13. Capacitated assignment with asymmetric cost matrix.
    table=[[rnd(8) for k in range(3)] for i in range(6)];a,c,d,e=r.sample(range(6),4)
    plans=[(sum(table[i][z] for i,z in enumerate(p)),''.join('JKL'[z] for z in p)) for p in set(permutations([0,0,1,1,2,2])) if p[a]==p[c] and p[d]!=p[e]]
    v,s=min(plans)
    setcase(13,'给JKL各分两项工作。每行三个数字为JKL各自完成成本。'+join(chr(65+i)+':'+''.join(map(str,row)) for i,row in enumerate(table))+f'。{chr(65+a)}和{chr(65+c)}改同一文件，须同一人；{chr(65+d)}和{chr(65+e)}须不同人。总成本最小，同分取负责人串字典序最小。按ABCDEF交负责人串/总成本。',f'{s}/{v}')
    # 14. Undo and snapshot with no redo.
    state=list('1234');stack=[];ops=[];snap=state[:]
    for _ in range(16):
        op=pick('WWWUSR')
        if op=='U' and stack:state=stack.pop();ops.append('撤')
        elif op=='S':snap=state[:];ops.append('存')
        elif op=='R':stack.append(state[:]);state=snap[:];ops.append('取')
        else:
            k=r.randrange(4);v=str(rnd(9));stack.append(state[:]);state[k]=v;ops.append('ABCD'[k]+v)
    setcase(14,'交接看板。ABCD初值和快照均1234。字母数字是写入。存=复制当前全表为快照；取=用快照覆盖全表。写入和取均压入操作前全表供撤销（即使值不变），存不入栈。撤=弹出最近记录恢复全表，不改快照。'+join(ops)+'。交最终ABCD串/快照串/仍可撤销次数。',''.join(state)+'/'+''.join(snap)+'/'+str(len(stack)))
    # 15. Deployment receipts invalidated by subsequent changes.
    state={k:'?' for k in 'ABCDE'};events=[]
    for i in range(23):
        k=pick('ABCDE');a=pick(['改','旁过','原过','原错','原过','原错','改'])
        if a!='旁过':state[k]={'改':'?','原过':'Y','原错':'N'}[a]
        events.append(k+a)
    setcase(15,'核对最新交付，ABCDE起初均未验收。每次改动仅使该事项先前证据作废，旁路通过不改变状态。原入口的最新结果决定通过Y或失败N，不清楚写?。'+join(events)+'。交ABCDE状态串/仍需在原入口复核的字母串（失败及未知，字母序，无写_）。',''.join(state.values())+'/'+ids(k for k,v in state.items() if v!='Y'))
    # 16. Backward compatibility of intermediate releases.
    names='ABCDEFG';u=mix(names);order=r.sample([(x,y) for i,x in enumerate(u) for y in u[i+1:]],7)
    pair=r.sample(range(6),2);x,y=u[min(pair)],u[max(pair)+1]
    sep=u[1],u[4]
    valid=[''.join(p) for p in permutations(names) if all(p.index(a)<p.index(c) for a,c in order) and p.index(y)-p.index(x)>=2 and abs(p.index(sep[0])-p.index(sep[1]))>1]
    setcase(16,'发布七个不同组件各一次。依赖要求 '+join(a+'先于'+c for a,c in order)+f'。{x}必须比{y}至少早两个位置，{sep[0]}和{sep[1]}不能相邻。交合法排列数/字典序第一串/最后一串。',f'{len(valid)}/{min(valid)}/{max(valid)}')
    # 17. Subtitle offsets cross minute boundaries.
    delta=pick([13,19,27,41]);times=r.sample(range(20,151),7);terms={'D':'下载','A':'添加','U':'更新','S':'搜索'}
    entries=[(t,pick('DAUS'),rnd(9)) for t in times];cut=pick(times)
    stamp=lambda t:f'{t//60:02d}:{t%60:02d}'
    setcase(17,'字幕D下载、A添加、U更新、S搜索。下列时间为分:秒，字母后为变量。'+join(f'{stamp(t)}{k}{{{n}}}' for t,k,n in entries)+f'。删去原时间{stamp(cut)}一条，其余各延后{delta}秒并按时间升序，译成中文，变量不变。各段为MM:SS译文{{数字}}，仅以/隔开。','/'.join(f'{stamp(t+delta)}{terms[k]}{{{n}}}' for t,k,n in sorted(entries) if t!=cut))
    # 18. Select two suppliers with an overlap penalty.
    table=[(rnd(7)+1,rnd(8)+2,pick('XYZ')) for i in range(7)]
    def best(cap):
        vals=[]
        for i,j in combinations(range(7),2):
            a,c=table[i],table[j];cost=a[0]+c[0];gain=a[1]+c[1]-3*(a[2]==c[2])
            if cost<=cap:vals.append((-gain,cost,chr(65+i)+chr(65+j)))
        return min(vals)[2] if vals else '_'
    lo=rnd(4)+5;hi=lo+4
    setcase(18,'选恰好两家参加活动，方案为费用/价值/渠道。'+join(chr(65+i)+':%d/%d/%s'%v for i,v in enumerate(table))+f'。总费用受限，总价值最大，渠道相同时总价值减3；同分取总费用低，再取字典序最小。交预算{lo}时的组合/预算{hi}时的组合/二者是否不同（Y或N）。每对按字母序连写，无解写_。',best(lo)+'/'+best(hi)+'/'+('Y' if best(lo)!=best(hi) else 'N'))

