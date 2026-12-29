"""One method per task, one independent Codex session per packet × arm."""
from random import Random
from client import HERE,load,dump,sha,MODEL,EFFORT,TIMEOUT
from cases import tasks
from challenge import replace
import json

ARMS={
 'A':'','A2':'',
 'G1':'请以这个领域经验丰富的资深专家身份完成。',
 'G2':'先把任务拆成有依赖关系的小步骤，按顺序完成后再合并结果。',
 'G3':'找一个能推翻初步答案的边界情况，检验它，必要时修正结果。',
 'G4':'用另一条独立思路复核一次。两种结果不一致时回到题面裁决。',
 'G5':'把每项硬要求列成验收清单，交付前逐项勾核，遗漏就修订。',
 'G6':'把每个关键输出对应到一条具体输入依据，没有证据的部分不要擅自补全。',
 'S':None,'T':None}
NAMES={'A':'普通请求','A2':'同文复测','G1':'专家角色','G2':'按依赖拆解','G3':'反例压力测试','G4':'异路复核','G5':'逐条验收','G6':'证据绑定','S':'场景组合 S','T':'场景组合 T'}
# A targeted prompt is a single operationalization, not the entire Wingtip lesson.
FAMILIES=[
 ('研究检索与事实核对','M17','先把每项主张对应到实际有效的原文和位置，再作判断。','M24','找不到依据就按缺证处理，不用近似材料填空。'),
 ('办公写作与通知','M15','先确认最终交付给谁、拿来做什么，再按接收要求整理成品。','N01','圈出读者必须采取的动作、时间和去向，再围绕这三点写。'),
 ('创意命名与文案','N02','先构思几个差异较大的候选，再筛出符合限制的成品。','N03','从最难满足的字词和位置往外写，最后填充自由部分。'),
 ('教学与误区诊断','M18','回到学习者做出选择的那一步，用一个能区分对错的反例诊断。','N04','从最后一行向前倒推，找到第一次不再等价的转换。'),
 ('计划与资源安排','M03','先检查最可能让整份计划返工的瓶颈，再安排其他工作。','N05','从截止点反推最晚可用时段，再按先后依赖向前排。'),
 ('文件与表格批处理','M07','把重复步骤抽成一条统一转换规则，逐项套用，再单独复核例外。','M13','先在一个易出错样本上试算，检查是否碰撞，再应用到全批。'),
 ('统计与实验比较','M05','先对齐两轮的样本身份、分母和跳过项，然后再比较。','M20','把参与选择的数据和最终独立评测的数据分开，避免复用污染。'),
 ('软件排错与诊断','M01','对照成功和失败路径，一次只比较一个改变的条件。','M23','找出最早偏离预期的步骤，先辨别原因，再看后续症状。'),
 ('代码评审与测试','M19','保留原有失败样本和判断条件，分别核对规格和实现。','M26','只从实际差异出发，逐个确认触发条件及可观察的影响。'),
 ('界面与交互设计','M09','先固定已经满意的部分，再对照用户真正卡住的那一步。','N06','按用户会实际走过的路径模拟操作，记录中途多走的步骤。'),
 ('性能与资源取舍','M22','按同一负载和结果质量建立可比基线，再判断是否提速。','M14','先把可用额度和停手条件写清，再比较下一次投入换来的收益。'),
 ('服务操作与授权','M10','把准备采取的操作和当前授权逐一核对，分清范围内和越界项。','M16','划分现有授权内可直接继续的步骤和出现新风险后需确认的步骤。'),
 ('团队协作与并行分工','M06','先匹配所需能力和可用执行者，交接只留缺失部分。','M21','给共享对象指定唯一写入者，再处理其他可并行的工作。'),
 ('多轮更正与交接','M11','交接时保留最新决定、已验证进度和唯一下一步。','N07','按时间顺序建立变更表，用后续明确更正替换早先条件。'),
 ('成果验收与交付','M02','回到用户原先遇到问题的入口，用原输入检查结果。','M12','把每项完成声明和对应的实际回执对齐，缺失的保留未知。'),
 ('重构迁移与发布','M25','先圈定旧接口必须维持的行为，再检查变更的回退路径。','N08','把变更拆成依赖图，按先决条件淘汰不可行的发布顺序。'),
 ('翻译本地化与转录','M08','每段摘录和原始定位一起搬运，确保能反查到原处。','N09','先锁定术语表和不能改动的占位符，再处理其他文本。'),
 ('需求澄清与选型','M04','区分会改变选择的歧义和无关缺失，只为前一种保留分支。','N10','先排除被全面占优的候选，再对余下选项逐条应用硬约束。')]
NAMES.update(dict(zip(['N%02d'%i for i in range(1,11)],['读者行动三项','多候选筛选','难词优先','倒推错步','逆向排程','路径模拟','更正台账','发布依赖图','锁定术语','支配筛选'])))
COUNT=16
SEED=20261228
BASE='以下是互相独立的中文工作单。仅据各单材料独立交付，不调用工具，不联网，不跨单借用规则。不输出过程。返回一个 JSON 对象，键为两位工单号，值一律为字符串。每单只交所要求的内容，不加说明或 Markdown。所有数字为十进制。'
def packet(b):
    r=Random(SEED+b*7919)
    rows=tasks(r,b)
    if b!=500: replace(rows,b)
    assert len(rows)==len(FAMILIES)
    rows=[dict(x,family=i) for i,x in enumerate(rows)]
    r.shuffle(rows)
    return [dict(x,key=f'{i+1:02d}') for i,x in enumerate(rows)]
def prompt(rows,arm):
    lines=[BASE]
    if ARMS[arm]:lines.append('对每项工作都应用这一建议：'+ARMS[arm])
    for x in rows:
        k=x['family']
        tip=FAMILIES[k][2 if arm=='S' else 4] if arm in ('S','T') else ''
        lines.append(x['key']+'　'+x['q']+(' 建议：'+tip if tip else ''))
    return '\n'.join(lines)
def build():
    rounds=[packet(b) for b in range(COUNT)]
    sched=[]
    for b in range(COUNT):
        ids=list(ARMS)
        Random(SEED+97*b).shuffle(ids)
        sched.extend([f'{b:02d}-{arm}' for arm in ids])
    return {'seed':SEED,'model':MODEL,'effort':EFFORT,'timeout':TIMEOUT,'rounds':rounds,'order':sched,
        'arms':ARMS,'families':FAMILIES,'prompts':{job:sha(prompt(rounds[int(job[:2])],job[3:])) for job in sched}}
if __name__=='__main__':
    import sys
    if '--pilot' in sys.argv: print(prompt(packet(500),'A'))
    else:
        out=HERE/'frozen.json'
        assert not out.exists()
        dump(out,build())
        print(sha(out.read_bytes()))
