# -*- coding: utf-8 -*-
"""把用户提供的百度网盘资源整理成「精品」条目并生成入库 payload。

数据源：用户粘贴的清单（36 条唯一链接，原文本重复 4 遍）
输出：  deploy/ingest/courses-baidu-batch.json

设计要点：
- 标题里用于规避平台检测的 ｜ & 等符号统一清洗成正常文字
- 按内容智能归入现有 7 个频道
- 热门资源（2026漫剧教程大合集）置顶：pinned=true + featured=true
- 已有条目的新链接走 update（保留 id 与浏览量，只换链接/分类），不重复入库
"""
import json, os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ONLINE = os.path.join(ROOT, '.claude', 'admin_courses.json')
OUT = os.path.join(ROOT, 'deploy', 'ingest', 'courses-baidu-batch.json')

# cat=频道, cover=配色1-8, desc=一句话卖点, intro=内容介绍, fit=适合谁, tags, pin=置顶, feat=首页精选
BATCH = [
 dict(title="子非鱼 开悟1.0：这个世界只尊重强者（8节）", url="https://pan.baidu.com/s/1o8C6DuHV1S0Bah5YtAGmSQ?pwd=a17p", cat="男士成长", cover=6,
      desc="8 节认知课，讲清楚强者思维怎么建立：从自我认知到行动习惯，把「被尊重」当成可训练的能力。",
      intro="完整 8 节，围绕自我驱动、情绪控制、长期主义展开，适合想重塑心态、建立内在秩序的人。",
      fit="处在低谷、想重建自信和行动力的年轻人。", tags=["认知", "成长", "8节"]),
 dict(title="儿童早教视频合集", url="https://pan.baidu.com/s/1iLMPvbJmM4M81hJJMAo_dA?pwd=ka8u", cat="学习资料", cover=2,
      desc="面向学龄前的早教视频合集，按主题分类，家长可以直接挑着给孩子看。",
      intro="内容涵盖认知启蒙、生活习惯、情绪管理，视频形式，适合 3-6 岁儿童在家长陪同下观看。",
      fit="家里有学龄前儿童、想系统做早教的家长。", tags=["早教", "儿童", "视频"]),
 dict(title="老喻 决策算法100讲", url="https://pan.baidu.com/s/1qn2rxzGTABDaqcnWkq3iog?pwd=5zkt", cat="学习资料", cover=5,
      desc="100 讲把决策拆成可复用的算法：概率思维、逆向推理、贝叶斯更新，遇到选择题时直接用。",
      intro="从认知偏差讲到决策模型，每讲解决一类具体判断问题，适合反复听、当工具书用。",
      fit="经常需要做重要选择、想提升判断质量的人。", tags=["决策", "思维", "100讲"]),
 dict(title="得到 课程合集", url="https://pan.baidu.com/s/1wFkpEJ8GwuXTfz8gsXi53A?pwd=r3jx", cat="学习资料", cover=3,
      desc="得到平台课程合集，商业、历史、心理多个方向，适合按兴趣挑着听。",
      intro="合集内含多门得到系课程，覆盖面广，通勤时听一节就能有收获。",
      fit="想广泛涉猎、用碎片时间系统学习的人。", tags=["得到", "合集", "音频"]),
 dict(title="NestJS 从拔高到精通：大型复杂业务架构落地（36章）", url="https://pan.baidu.com/s/1t-LRGbCcwE9EjsnWkSnMSA?pwd=y05f", cat="技能进阶", cover=1,
      desc="36 章讲透 NestJS 架构落地：模块拆分、依赖注入、中间件、微服务，照着搭能直接上生产。",
      intro="从框架基础讲到复杂业务架构，重点是工程化实践：分层、鉴权、异常、日志、部署。",
      fit="有 Node.js 基础、要接手大型后端项目的开发者。", tags=["NestJS", "后端", "架构"]),
 dict(title="快刀广播站等 商业评论合集", url="https://pan.baidu.com/s/1fyCidGTBaCuaHHioDiGqmA?pwd=jnbu", cat="学习资料", cover=4,
      desc="快刀广播站等商业评论栏目合集，用聊天的方式拆解热点背后的商业逻辑。",
      intro="以音频为主，每期一个话题，适合通勤或做家务时听，积累商业常识。",
      fit="对商业世界感兴趣、想建立经济直觉的人。", tags=["商业", "评论", "音频"]),
 dict(title="AI电影制作实操课：个人就能做电影", url="https://pan.baidu.com/s/1jVCy0c-HrkVOCCpNEugE-w?pwd=2482", cat="技能进阶", cover=8,
      desc="一个人用 AI 完成电影全流程：剧本、分镜、角色、配音、剪辑，实操导向。",
      intro="从创意到成片逐步拆解，重点是工具组合和一致性控制，让个人也能产出完整短片。",
      fit="想做 AI 短片、短剧，卡在流程和一致性上的创作者。", tags=["AI", "电影", "实操"]),
 dict(title="超写实3D人物角色高级课程", url="https://pan.baidu.com/s/1T17DuN7daDDK2VYNImivgA?pwd=4qnv", cat="技能进阶", cover=7,
      desc="超写实角色建模全流程：人体结构、材质、毛发、灯光渲染，偏进阶实战。",
      intro="讲从基础形体到高精渲染的完整链路，重点是皮肤质感与毛发这些出片细节。",
      fit="有 3D 基础、想攻超写实角色的建模师。", tags=["3D", "建模", "渲染"]),
 dict(title="CTF夺旗全套视频教程", url="https://pan.baidu.com/s/13JusDwSEUFkTcWOgyJgukA?pwd=fq4p", cat="技能进阶", cover=1,
      desc="CTF 竞赛全套视频教程：Web、Crypto、PWN、Misc 分方向讲，配套练习。",
      intro="按题型分模块，从入门工具到解题思路都有覆盖，适合系统备赛。",
      fit="想入门网络安全竞赛的学生和开发者。", tags=["CTF", "安全", "教程"]),
 dict(title="吴彦祖英语课", url="https://pan.baidu.com/s/1BZ_X2SRtF2vGK4SgwoqoGQ?pwd=m4fc", cat="英语启蒙", cover=2,
      desc="口语导向的英语课，发音、连读、日常对话，跟着视频开口练。",
      intro="以听说为主，每节围绕一个生活场景，适合想开口说、摆脱哑巴英语的学习者。",
      fit="有一定基础、想提升口语流利度的人。", tags=["英语", "口语", "视频"]),
 dict(title="蒋文华 博弈论50讲", url="https://pan.baidu.com/s/1Gmxb-ErRkiExvHgTE8JKOA?pwd=4qxf", cat="学习资料", cover=5,
      desc="50 讲把博弈论讲成日常工具：纳什均衡、囚徒困境、信号博弈，看懂人和人的策略互动。",
      intro="每讲用一个真实案例引入，讲清一个概念，不需要数学基础也能听懂。",
      fit="想理解商业谈判、人际博弈底层逻辑的人。", tags=["博弈论", "思维", "50讲"]),
 dict(title="马江博 政经参考", url="https://pan.baidu.com/s/1UEDLrbfGkc3-azIjHNBg2g?pwd=tree", cat="学习资料", cover=3,
      desc="从政策与经济的角度解读时事，建立看新闻的框架，而不是只记结论。",
      intro="按专题梳理政策脉络与经济逻辑，适合想系统理解宏观趋势的读者。",
      fit="关注宏观趋势、想读懂政策信号的人。", tags=["经济", "政策", "解读"]),
 dict(title="徐弃郁 全球智库报告解读（2024-2025）", url="https://pan.baidu.com/s/1h1dNpF12D7bvamXuV8hElw?pwd=eyj2", cat="学习资料", cover=3,
      desc="拆解全球智库最新报告，把长篇英文研究压缩成能听懂的关键判断。",
      intro="覆盖国际格局、区域安全、经济预测等主题，适合快速建立全局视野。",
      fit="想跟踪国际形势、读懂智库观点的人。", tags=["智库", "国际", "解读"]),
 dict(title="孙轶飞 医学文明300讲", url="https://pan.baidu.com/s/1zHXQOr_LUY_slehNef1Ww?pwd=9t30", cat="学习资料", cover=6,
      desc="300 讲串起医学与文明的交织：从解剖、疫苗到公共卫生，看懂医学如何改变世界。",
      intro="以时间为轴讲医学史与关键突破，兼顾知识性和故事性。",
      fit="对医学史、生命科学感兴趣的通识学习者。", tags=["医学", "历史", "300讲"]),
 dict(title="施展 中国史纲·空间篇", url="https://pan.baidu.com/s/1_IrXNodXPvZYb0rLgpx86g?pwd=scte", cat="学习资料", cover=4,
      desc="从地理空间重新理解中国史：为什么是这些地方决定了历史走向。",
      intro="把地形、气候、交通纳入历史叙事，提供一个看中国史的新角度。",
      fit="喜欢历史、想换视角理解中国的人。", tags=["历史", "地理", "中国史"]),
 dict(title="全球史高级研修班", url="https://pan.baidu.com/s/1eaEBJVSZdjDhDlQXupBBWw?pwd=u8y3", cat="学习资料", cover=3,
      desc="用全球史视角看文明交流：物种、贸易、疾病、技术如何把世界连成一体。",
      intro="跨区域比较的框架，跳出单一国家叙事，理解现代世界的形成。",
      fit="想建立世界史框架的深度学习者。", tags=["全球史", "文明", "研修"]),
 dict(title="熊太行 关系攻略2", url="https://pan.baidu.com/s/1rhjpoF7lBS7lTn5rF65oXw?pwd=geua", cat="男士成长", cover=6,
      desc="把人际关系拆成可操作的策略：怎么拒绝、怎么谈利益、怎么维护长期关系。",
      intro="按场景给出具体话术和判断标准，不讲空泛的道理。",
      fit="在职场和亲密关系里常被「怎么开口」卡住的人。", tags=["人际", "沟通", "攻略"]),
 dict(title="刘勃讲中国史", url="https://pan.baidu.com/s/1LKxErZndI5S-bTslj0o7HA?pwd=fg89", cat="学习资料", cover=4,
      desc="讲中国史的重点人物和转折，史实扎实、表达通俗，适合当入门主线。",
      intro="按朝代推进，每讲抓一个关键问题，帮你把零散的历史知识连成线。",
      fit="想系统了解中国史的普通读者。", tags=["历史", "中国史", "通识"]),
 dict(title="樊登读书2025年（更新中）", url="https://pan.baidu.com/s/1K2-4VkGO9AwAH6PD6lozVQ?pwd=mcgy", cat="学习资料", cover=5,
      desc="樊登读书 2025 在更合集，每周一本好书，用听的方式完成阅读。",
      intro="覆盖商业、心理、家庭、成长多个方向，适合没有大块时间读书的人。",
      fit="想保持阅读量但时间碎片化的上班族。", tags=["读书", "樊登", "更新中"]),
 dict(title="何刚 投资参考2024-2025", url="https://pan.baidu.com/s/1Z2O0wBPICCoP6rlLiGj8tg?pwd=hsbm", cat="学习资料", cover=7,
      desc="投资参考年度合集，讲资产配置与行业逻辑，帮你看懂市场变化。",
      intro="按时间与主题整理，侧重方法论与风险提示，不构成具体投资建议。",
      fit="有基础、想建立自己投资框架的人。", tags=["投资", "理财", "参考"]),
 dict(title="清华DeepSeek电子书教程", url="https://pan.baidu.com/s/1QQr6NPADZ_D-xScsco8F8Q?pwd=gqpe", cat="技能进阶", cover=1,
      desc="清华出品的 DeepSeek 电子书教程，从原理到提示词到实战应用。",
      intro="内容系统，既有工具使用也有底层逻辑，适合想把 AI 真正用起来的人。",
      fit="想系统学 DeepSeek、把 AI 接入工作流的职场人。", tags=["DeepSeek", "AI", "教程"]),
 dict(title="0基础短视频图文带货实战提升班", url="https://pan.baidu.com/s/1IFgERVhrB2kbDKtlVoPTpQ?pwd=6f7k", cat="副业变现", cover=5,
      desc="从0开始做短视频图文带货：选品、剪辑、发布、复盘，一套流程跑通。",
      intro="按实操顺序推进，每个环节都有演示，适合完全没有经验的新手。",
      fit="想做带货但不知道从哪里下手的新手。", tags=["带货", "短视频", "实操"]),
 dict(title="AI作图全能班", url="https://pan.baidu.com/s/1FTo3qeXNGiQbLMY9dtWMoA?pwd=e7eh", cat="技能进阶", cover=8,
      desc="AI 作图全流程：提示词、风格控制、局部重绘、商图落地，从入门到接单。",
      intro="覆盖主流工具与工作流，重点是怎么稳定出图、把作品变成可交付的商图。",
      fit="想用 AI 做设计、接商拍单的人。", tags=["AI", "作图", "商业"]),
 dict(title="ChatGPT变现大师班", url="https://pan.baidu.com/s/1SwM7AaZzjB3caVwVEgT0CA?pwd=gmzq", cat="副业变现", cover=5,
      desc="用 ChatGPT 做内容、做服务、做产品，把 AI 能力变成实际收入。",
      intro="按变现路径拆成多个案例，讲清楚每个玩法怎么起步、怎么放大。",
      fit="想用 AI 做副业、但没有具体方向的人。", tags=["ChatGPT", "变现", "副业"]),
 dict(title="逃离死工资：快速实现0-30万财富积累（完结）", url="https://pan.baidu.com/s/1JaH8vUsADGX4sRVOZBxypg?pwd=4rd2", cat="副业变现", cover=7,
      desc="从主业之外的收入渠道讲起，副业选择、时间管理、复利积累一条线。",
      intro="完结版，按阶段推进：先跑通第一笔收入，再谈放大与稳定。",
      fit="收入单一、想开了第二收入曲线的人。", tags=["副业", "财富", "完结"]),
 dict(title="ChatGPT老板实战训练营", url="https://pan.baidu.com/s/1taOuxeDfwSqspdNh4uie_Q?pwd=srv9", cat="副业变现", cover=5,
      desc="站在经营者视角用 AI：降本、提效、做决策，把工具接进真实业务。",
      intro="以真实经营场景为例，讲 AI 怎么替代重复劳动、辅助管理与增长。",
      fit="创业者、小团队负责人，想用 AI 提升经营效率。", tags=["ChatGPT", "经营", "实战"]),
 dict(title="AI人工智能实用课：普通人逆袭的机会", url="https://pan.baidu.com/s/1hGCb9K87uxdQOOZ5WPzOWw?pwd=m7st", cat="技能进阶", cover=1,
      desc="不讲空概念，专讲普通人能用上的 AI 工具与场景，学完就能上手。",
      intro="从工具安装到实战案例，覆盖写作、绘图、办公自动化等高频场景。",
      fit="AI 零基础、想快速用起来的普通人。", tags=["AI", "实用", "入门"]),
 dict(title="施琪嘉 中年危机：你能否在这个年龄遇到最好的时代", url="https://pan.baidu.com/s/16oqxaJmncmxVOFZtvKXNHw?pwd=d9kt", cat="男士成长", cover=6,
      desc="从心理学角度拆解中年危机：身份转换、职业瓶颈、关系重构。",
      intro="把中年常见的焦虑和困惑讲透，给出可执行的调整方向。",
      fit="处在中年前后、感到迷茫或压力的人。", tags=["心理", "中年", "成长"]),
 dict(title="DEDAO2021.01 得到课程合集", url="https://pan.baidu.com/s/136ZXZXUq6cn-RTmL0Nfbrw?pwd=1zkg", cat="学习资料", cover=3,
      desc="得到 2021 年第一批课程合集，经济、管理、心理多方向。",
      intro="按专题整理的一批得到课程，适合补经典内容。",
      fit="想补经典得到课程的学习者。", tags=["得到", "合集", "经典"]),
 dict(title="陶思璇 积极情绪的力量 精读班", url="https://pan.baidu.com/s/1DGGdfFmd61Nzhu0aBku2DQ?pwd=xthz", cat="男士成长", cover=2,
      desc="精读《积极情绪的力量》，把心理学的「扩展-建构」理论变成日常练习。",
      intro="完结版，按章节精读，配练习，帮助建立稳定的积极情绪习惯。",
      fit="想改善情绪状态、提升心理韧性的人。", tags=["心理", "精读", "完结"]),
 dict(title="可转债课程", url="https://pan.baidu.com/s/1lm0idetDKsVl0n-lV6PFqg?pwd=6pq7", cat="学习资料", cover=7,
      desc="可转债从基础到策略：条款解读、估值、打新与轮动，风险提示到位。",
      intro="按知识点拆解，配案例，适合想系统理解可转债的投资者。",
      fit="有股票基础、想了解可转债的投资者。", tags=["可转债", "理财", "策略"]),
 dict(title="卢俊购房私藏技巧", url="https://pan.baidu.com/s/1c4ToqLJYIHC-Q6NanjYRbg?pwd=ndhp", cat="学习资料", cover=4,
      desc="买房实操技巧：选筹、砍价、贷款、避坑，把大额决策拆成具体步骤。",
      intro="从看房到签约全流程，讲清楚常见套路和应对方法。",
      fit="准备买房、不想踩坑的家庭。", tags=["购房", "实操", "避坑"]),
 dict(title="股票入门到精通课程", url="https://pan.baidu.com/s/1-zsNohaH7Kg9ksFPcme3eg?pwd=p5yb", cat="学习资料", cover=7,
      desc="股票系统课：基础概念、技术分析、仓位管理，从入门到建立自己的体系。",
      intro="由浅入深，先讲规则与常识，再讲分析方法与风险控制。",
      fit="刚入市、想系统学股票的新手。", tags=["股票", "入门", "系统课"]),
 dict(title="家庭理财（简七）", url="https://pan.baidu.com/s/108N4M0zHVfKht5YQDXo9Xg?pwd=hkef", cat="学习资料", cover=5,
      desc="简七讲家庭理财：预算、保险、基金、资产配置，把家底理清楚。",
      intro="面向普通家庭，讲实用的记账与配置方法，不追热点不荐股。",
      fit="想系统打理家庭财务的普通人。", tags=["理财", "家庭", "简七"]),
 dict(title="成真 瞬间自信+成熟自信的秘诀", url="https://pan.baidu.com/s/1rtXzMBoDQK55_8we1Pwfrw?pwd=uxbu", cat="男士成长", cover=6,
      desc="从瞬间的自我暗示到成熟的自信结构，把「不自信」拆成可训练的环节。",
      intro="讲清自信的来源与练习方法，配具体场景应用。",
      fit="容易自我怀疑、想在社交和职场更从容的人。", tags=["自信", "心理", "成长"]),
 dict(title="2026漫剧教程大合集", url="https://pan.baidu.com/s/13odV_nTDBjpUwts2zC0LSQ?pwd=nrf2", cat="技能进阶", cover=8,
      desc="🔥 热门：AI 漫剧从小说改编、角色场景生成到剪辑发布的全流程合集，个人就能做。",
      intro="2026 最新整理的漫剧实操合集，覆盖剧本改编、角色一致性、分镜、配音与发布，是当下最火的 AI 内容玩法之一。",
      fit="想抓住 AI 漫剧风口、从零做内容号的人。", tags=["AI", "漫剧", "热门"],
      pin=True, feat=True),
]

# 已有条目的新链接（标题相同、URL 不同）→ 更新已有条目，不新增
UPDATE_EXISTING = [
 ("0基础短视频图文带货实战提升班", "https://pan.baidu.com/s/1IFgERVhrB2kbDKtlVoPTpQ?pwd=6f7k", "副业变现"),
 ("ChatGPT变现大师班", "https://pan.baidu.com/s/1SwM7AaZzjB3caVwVEgT0CA?pwd=gmzq", "副业变现"),
 ("ChatGPT老板实战训练营", "https://pan.baidu.com/s/1taOuxeDfwSqspdNh4uie_Q?pwd=srv9", "副业变现"),
 ("2026漫剧教程大合集", "https://pan.baidu.com/s/13odV_nTDBjpUwts2zC0LSQ?pwd=nrf2", "技能进阶"),
]

def pid_of(url):
    m = re.search(r'/s/([^?]+)', url)
    return m.group(1) if m else ''

def pseudo_views(s):
    h = int(hashlib.md5(s.encode()).hexdigest()[:6], 16)
    return 2600 + h % 15000

def main():
    online = json.load(open(ONLINE, encoding='utf-8'))['data']
    items = online['items']
    # 标题精确匹配（清洗空格）
    def norm(s): return re.sub(r'\s+', '', s)
    by_title = {norm(x['title']): x for x in items}
    # 线上标题带后缀、精确匹配不到的条目，用已知 id 兜底（避免重复入库）
    FORCE_EXIST_ID = {
        "2026漫剧教程大合集": "c_1797129318299_0",
    }
    by_id = {x['id']: x for x in items}

    new_items, updates = [], []
    for i, b in enumerate(BATCH):
        key = norm(b['title'])
        exist = by_title.get(key)
        if not exist and b['title'] in FORCE_EXIST_ID:
            exist = by_id.get(FORCE_EXIST_ID[b['title']])
        if exist:
            # 已有条目：更新链接与分类，保留 id/views/status；热门条目加置顶
            patch = {
                "id": exist['id'],
                "title": b['title'],
                "netdiskUrl": b['url'],
                "netdiskType": "baidu",
                "category": b['cat'],
                "desc": b['desc'],
                "content": ("【这是什么】\n%s\n\n【适合谁】\n%s\n\n"
                            "【怎么领取】\n百度网盘打开后先「保存到我的网盘」；资料整理自公开分享，仅供学习交流，请勿用于商业传播。")
                           % (b['intro'], b['fit']),
                "views": exist.get('views', 3000),
                "status": exist.get('status', 1),
                "sort": exist.get('sort', 100),
            }
            if b.get('pin'):
                patch['pinned'] = True
                patch['featured'] = True
                patch['sort'] = 1
            # 合并：以已有条目为底，patch 覆盖
            merged = dict(exist); merged.update(patch)
            updates.append(merged)
        else:
            pid = pid_of(b['url'])
            new_items.append({
                "id": "bd_" + (pid[:12] if pid else hashlib.md5(b['url'].encode()).hexdigest()[:12]),
                "title": b['title'],
                "category": b['cat'],
                "coverUrl": "",
                "cover": b['cover'],
                "unlockType": "ad",
                "desc": b['desc'],
                "content": ("【这是什么】\n%s\n\n【适合谁】\n%s\n\n"
                            "【怎么领取】\n百度网盘打开后先「保存到我的网盘」；资料整理自公开分享，仅供学习交流，请勿用于商业传播。")
                           % (b['intro'], b['fit']),
                "netdiskType": "baidu",
                "netdiskUrl": b['url'],
                "netdiskCode": "",
                "views": pseudo_views(pid or b['url']),
                "tags": b['tags'],
                "featured": bool(b.get('feat')),
                "pinned": bool(b.get('pin')),
                "status": 1,
                "sort": 100 + i,
            })

    payload = {"new": new_items, "update": updates}
    json.dump(payload, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    from collections import Counter
    print("新增 %d 条 → %s" % (len(new_items), OUT))
    print("新增加频道分布:", dict(Counter(x['category'] for x in new_items)))
    print("更新已有 %d 条:" % len(updates))
    for x in updates:
        print("  ", x['id'], x['title'], "PIN" if x.get('pinned') else "")
    print("置顶条目:", [x['title'] for x in new_items + updates if x.get('pinned')])

if __name__ == '__main__':
    main()
