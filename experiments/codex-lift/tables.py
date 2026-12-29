"""Render a portable, human-readable table appendix from the verified export."""
from analysis import OUT,load,HERE
s=load(OUT/'summary.json')
def fmt(x):return ('%+.2f'%x if x else '0').replace('.00','')
def p(x):return '—' if x is None else '<0.001' if x<.001 else f'{x:.3f}'
def rel(r):return fmt(r['relative'])+'%' if r['relative'] is not None else '无基线'
def ci(r):return '退化' if r['flat'] else fmt(r['lo'])+' 至 '+fmt(r['hi'])
out=['# 全部配对结果','[实验报告](实验报告.md) · [逐题翻看](../../web/lift.html) · [复算与字段说明](复算说明.md)',
     '表中差值和区间均为百分点，正值表示增加。相对变化另带百分号。进和退是同一题由错变对和由对变错的次数。区间退化代表观察到的区组差完全相同，无法由这组数据证明等效。']
def emit(title,cols,rows):
    out.extend(['## '+title,'| '+' | '.join(cols)+' |\n| '+' | '.join(['---']+['---:']*(len(cols)-1))+' |\n'+'\n'.join('| '+' | '.join(str(x) for x in row)+' |' for row in rows)])
def summary(r):
    return [r['name'],str(r['b'])+'/'+str(r['n']),f"{r['rate']:.2f}%",fmt(r['delta']),rel(r),str(r['win'])+' / '+str(r['loss']),ci(r),p(r.get('p')),p(r.get('holm'))]
cols=['方法','通过数','比例','差值','相对变化','进 / 退','95% 区间','原始 p','校正 p']
emit('完整材料下的交付通过率',cols,[summary(x) for x in s['overall']])
out.append('下面两表的每个数字来自 16 对。S 和 T 每类的实际提示不同，每次答题都同时处理 18 道题。逐类数据只作探索。')
emit('六条通用建议分任务变化',['题类','普通组','同文','专家','拆解','反例','异路','清单','证据'],[[r['category'],str(r['b'])+'/16',*[fmt(t['delta']) for t in s['byTask'] if t['task']==r['task'] and t['arm'] not in ('A','S','T')]] for r in s['byTask'] if r['arm']=='A'])
emit('36 条场景改写分任务变化',['题类','编号和方法','普通→加提示','差值','相对变化','进 / 退','95% 区间'],[[r['category'],r['method']+' '+r['name'],str(r['a'])+'→'+str(r['b']),fmt(r['delta']),rel(r),str(r['win'])+' / '+str(r['loss']),ci(r)] for r in sorted(s['byTask'],key=lambda x:x['task']) if r['arm'] in ('S','T')])
for metric,title in [('hit','首轮命中预定目标'),('valid','按任一公开口径正确交付'),('match','选中预定口径（未要求结果正确）')]:
    data=[r for r in s['field'] if r['metric']==metric and r['ref']=='A']
    emit('文件实作 · '+title,cols,[summary(r) for r in data if r['category']=='全部'])
    emit(title+'的分任务变化',['类别','自选','告知偏好','要求复核','两者都有'],[[r['category'],str(r['b'])+'/4',*[str(t['b'])+'/4（'+fmt(t['delta'])+'）' for t in data if t['category']==r['category'] and t['arm']!='A']] for r in data if r['category']!='全部' and r['arm']=='A'])
out.append('各类文件任务只有 4 对。括号内为相对自选组的百分点变化。以上均以完整分母计算。跨日对照、完整区间与每格进退见 [CSV 文件说明](复算说明.md)。')
emit('按最终会话回执统计成本',['实验','组别','会话数','平均秒','中位秒','有成功命令','输入 token','其中缓存','输出 token'],[[('主实验' if k=='main' else '实作'),a,u['sessions'],round(u['seconds'],2),round(u['median'],2),u['tool_ok'],u['input_tokens'],u['cached_input_tokens'],u['output_tokens']] for k,d in s['meta'].items() for a,u in d['arms'].items()])
(HERE/'全部配对结果.md').write_text('\n\n'.join(out)+'\n',encoding='utf-8')
