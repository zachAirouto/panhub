# -*- coding: utf-8 -*-
"""把抓取到的夸克分享整理成「精品」课程条目并推送到线上。

数据源：deploy/ingest/share-crawl.json（crawl_quark.py 产出）
输出：  deploy/ingest/courses-new.json
"""
import json, os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CRAWL = os.path.join(ROOT, "deploy", "ingest", "share-crawl.json")
OUT = os.path.join(ROOT, "deploy", "ingest", "courses-new.json")

# pwdId -> 人工整理的元信息（title / 分类 / 一句话 / 适读人群 / 标签 / 解锁方式 / 配色）
META = {
    "269b0044a04f": dict(
        title="AI 网赚 8 个项目实操合集", cat="副业变现", cover=5, unlock="ad", featured=True,
        desc="8 个能照抄的小项目：AI 唐诗宋词号、同城引流、奇闻中视频、网盘拉新、0 成本 AI 玩法，每个都是完整起号流程。",
        intro="一共 8 个项目，每个项目一套独立课程：百度文案 3.0、AI 唐诗宋词号、AI 短视频带货、同城项目、视频号分成计划与网盘拉新、零成本 AI 玩法、奇闻阁中视频、AI 破局手册。",
        fit="想找一个能立刻上手的小项目，先挑一个对味的照着做，比一次学八个更有效。",
        tags=["视频课", "8 个项目", "起号"]),
    "76e3bc1b1fb3": dict(
        title="99 套小吃配方 + 创业落地指南", cat="创业开店", cover=4, unlock="ad", featured=True,
        desc="99 道小吃的完整制作视频：热干面、安徽板面、羊肉米线、炸串、麻辣兔头、灌汤包，配一份从选址到开店的落地指南。",
        intro="视频按品类编号，从香辣撒料这类基础调料讲到单品制作，再到餐饮运营。想摆摊或开小店，先把单品做稳定。",
        fit="准备摆摊、开小吃店，或者想给现有门店加新品的人。",
        tags=["配方", "小吃", "视频课"]),
    "cef877260793": dict(
        title="0 基础做小红书电商（无货源）", cat="副业变现", cover=5, unlock="ad", featured=True,
        desc="采购号设置、排行榜选品、黑马截流选品、笔记违规自查、优惠券与个体户办理，一节一个小问题，61 节录屏。",
        intro="这套课的特点是「碎」：每节只解决一个具体操作问题，遇到卡点可以直接跳到对应那节。",
        fit="完全没做过小红书电商，或者开了店但不知道每天该干什么的人。",
        tags=["无货源", "选品", "小红书"]),
    "2dd60f62097a": dict(
        title="2026 闲鱼无货源保姆级教程", cat="副业变现", cover=7, unlock="free",
        desc="闲鱼无货源的最新玩法，含一份飞书文档版操作手册和配套素材，不用囤货，跟着做就能上架。",
        intro="资料不多但都是干货：一份飞书文档把流程写清楚了，另外配了闲鱼实操素材。",
        fit="想零成本试水电商、又不想压货的人，先从这条免费的看起。",
        tags=["闲鱼", "无货源", "文档"]),
    "bc58d4aeb985": dict(
        title="女装切片爆单全流程实操", cat="副业变现", cover=5, unlock="ad",
        desc="从准备素材、剪辑（去重、字幕、背景音乐、框架）到开通橱窗挂商品，29 节把一个切片号跑通。",
        intro="按模块推进：准备 → 找对标 → 剪辑实操（框架/字幕/去重/背景音乐）→ 开通橱窗挂商品 → 爆单复盘。",
        fit="想做抖音切片带货、但剪辑和挂车流程一直没跑通的人。",
        tags=["切片", "抖音", "剪辑"]),
    "20f0882b7e24": dict(
        title="AI 绘画做电商虚拟模特图", cat="技能进阶", cover=1, unlock="ad", featured=True,
        desc="用 Stable Diffusion + ControlNet 把衣服图穿到模特身上：换脸、修手、局部重绘、高清放大、整套图风格统一，42 节。",
        intro="主攻电商场景：衣服/首饰/眼镜/帽子怎么上身，假人台怎么转真人模特，套图怎么保持风格一致，最后是修手和高清放大这些细节活。",
        fit="做电商图、接商拍单，或者想用 AI 省掉模特拍摄成本的人。",
        tags=["AI", "StableDiffusion", "电商图"]),
    "7011064ac8ce": dict(
        title="AI 漫剧制作全流程（60 节）", cat="技能进阶", cover=8, unlock="ad",
        desc="小说改剧本、剧本转分镜、场景建模、溶图、剪映剪辑发布，一条流水线跑通漫剧量产。",
        intro="从「ai 生成视频的逻辑」讲起，重点是模板化：剧本模板、分镜模板、元素模板建好之后，后面每集都能套着做。",
        fit="想做 AI 漫剧/短剧号，卡在分镜和一致性上的人。",
        tags=["AI", "漫剧", "分镜"]),
    "50c96f617350": dict(
        title="AI 外贸宝典：ChatGPT + Midjourney", cat="技能进阶", cover=1, unlock="ad",
        desc="用 ChatGPT 开发客户、写开发信、做 SEO 标题，用 Midjourney 出产品图和包装图，还有 AI 口播视频，57 节。",
        intro="外贸场景全覆盖：客户开发、社媒文案、PPT、建站 SEO、产品图/包装图、口播视频，工具组合讲得很细。",
        fit="做外贸、跨境电商，想把 AI 真正接进日常业务的人。",
        tags=["外贸", "ChatGPT", "Midjourney"]),
    "31a71a2dea67": dict(
        title="Codex 7 天做出能收钱的私域站", cat="技能进阶", cover=6, unlock="ad",
        desc="从网站认知、商用框架、主题插件，到用 Codex 开发注册登录与验证功能，全程录屏，7 天能自己搭一个能收费的站。",
        intro="课程按天推进：认知 → 框架 → 主题插件 → 建站要领 → 安装使用 → 实战速通 → 注册登录功能开发。",
        fit="不会写代码但想自己搭一个能收钱、能沉淀客户站点的人。",
        tags=["Codex", "建站", "AI 开发"]),
    "62adcd04bb5f": dict(
        title="餐饮店降维打击课（17 节）", cat="创业开店", cover=4, unlock="ad",
        desc="味觉记忆、爆品打造、店名与超级符号、门头信号、门店模型，一门偏品牌和营销的餐饮课。",
        intro="不讲做菜，讲怎么让顾客记住你：味觉记忆怎么形成、爆品怎么选、店名有哪些坑、门头要放什么信号。",
        fit="已经开店或准备开店，想解决「东西不差但没人来」的人。",
        tags=["餐饮", "品牌", "营销"]),
    "c898f1effdbb": dict(
        title="抖店 0-1 实操落地全方案", cat="副业变现", cover=7, unlock="ad",
        desc="店铺类型、运费模板、飞鸽客服、优惠券拼团、发货规则，再到动销与不动销起店流程，61 节按顺序看就能开店。",
        intro="从注册店铺开始一步步来，后半段专讲「动销起店」和「不动销铺货起店」两套打法。",
        fit="想开抖店但被后台一堆设置卡住的新手。",
        tags=["抖店", "开店", "实操"]),
    "b67e9cfbb539": dict(
        title="抖音图文带货 16.0（4 月新课）", cat="副业变现", cover=5, unlock="ad",
        desc="基础班 + 精英班 + 视频混剪 + 男士赛道，含原创实拍与选品实操，附一份可搜索的全网资源表。",
        intro="16.0 版本新增了原创实拍和视频混剪，赛道拆得更细，另附一份 Excel 资源表可搜索下载。",
        fit="做抖音图文带货、想换赛道或提转化的人。",
        tags=["图文带货", "抖音", "选品"]),
    "24979c7f6006": dict(
        title="派妈流量变现私教课（小红书）", cat="副业变现", cover=6, unlock="ad", featured=True,
        desc="人设定位、对标账号、起号方法、爆款笔记、薯店选品、量产交付、售卖测试，60 节成体系的私教课。",
        intro="结构很完整：底层逻辑 → 人设 → 起号 → 内容 → 商业认知 → 薯店 → 交付与售卖测试，适合按章节系统学。",
        fit="想把小红书做成能稳定变现的账号，而不是碰运气爆一篇的人。",
        tags=["小红书", "人设", "变现"]),
    "70e3551203d8": dict(
        title="全域多平台引流私域打法", cat="副业变现", cover=7, unlock="ad",
        desc="小红书自动养号/截流/矩阵克隆、抖音养号截流、视频号 RPA 截流，一套把公域流量导进私域的流程。",
        intro="按平台拆：小红书（养号、截流、矩阵克隆图文与视频）、抖音（养号截流）、视频号（RPA 截流），最后讲变现和注意事项。",
        fit="手里有私域承接能力、缺稳定流量来源的人。",
        tags=["引流", "私域", "矩阵"]),
    "ac62a660cb35": dict(
        title="视频号每天 1 小时卖书法毛笔", cat="副业变现", cover=5, unlock="free",
        desc="用 AI 扩图做书法内容，视频号引流到成交，附 1900 个毛笔书法素材，一个人一台手机就能跑。",
        intro="项目很小但闭环完整：AI 扩图出内容 → 账号设置 → 引流 → 成交，素材直接给了 1900 个。",
        fit="想低成本试一个内容带货项目的人，先看这条免费的。",
        tags=["视频号", "AI 扩图", "带货"]),
    "9e4652ff84d9": dict(
        title="外贸沟通话术 + 商务书写（56 节）", cat="技能进阶", cover=1, unlock="ad",
        desc="报价跟进、逼单、催款、延期解释、客户已有供应商怎么破局，还有展会邀约和代理协议，能直接抄的英文话术。",
        intro="全是场景题：客户不回、要压价、有固定供应商、货期延误、催款、清货通知……每个场景给现成话术和邮件写法。",
        fit="做外贸业务，写邮件和谈判时不知道该怎么开口的人。",
        tags=["外贸", "话术", "邮件"]),
    "891a095012e8": dict(
        title="闲鱼小众玩法：情感咨询赛道", cat="副业变现", cover=5, unlock="free",
        desc="在闲鱼做情感咨询接单，从项目准备、素材图、引流到变现的完整拆解，10 节。",
        intro="冷门赛道拆解：怎么包装服务、怎么做素材图、怎么在闲鱼引流到私聊成交。",
        fit="想找一个竞争没那么激烈的闲鱼类目试水的人。",
        tags=["闲鱼", "情感咨询", "副业"]),
    "967a72e98fba": dict(
        title="AI 短剧漫剧 2026 资料大全", cat="技能进阶", cover=8, unlock="ad",
        desc="新手教程、漫剧提示词、分镜运镜指令、Coze 工作流源码、SKILL 包，还带 3T 电子书库入口，做漫剧的素材一站配齐。",
        intro="偏资料库：提示词、指令整理、工作流源码、SKILL 包都在，画质被网盘压缩的视频建议下载后再看。",
        fit="已经在做 AI 漫剧，缺提示词和工作流模板的人。",
        tags=["AI", "短剧", "提示词"]),
    "0d9ef5c1ba94": dict(
        title="陈丫丫小吃创业培训（60 节）", cat="创业开店", cover=4, unlock="ad",
        desc="小吃行业痛点、品类特点、产品打磨、员工管理、摆摊开店流程、选址谈位置，偏落地的餐饮创业课。",
        intro="和配方课互补：这套讲经营。从选品类、做产品，到谈位置、管员工、把账号做起来。",
        fit="准备做小吃生意，想知道「除了会做还要会什么」的人。",
        tags=["小吃", "创业", "开店"]),
    "7941e7191eed": dict(
        title="日引 200+ 创业粉，卖项目月入 3W", cat="副业变现", cover=6, unlock="free",
        desc="讲怎么单人做知识付费、怎么把流量变成项目成交，4 节讲透从引流到变现的路径。",
        intro="一共 4 节：项目介绍、操作流程、单人做知识付费的思路、实战复盘。",
        fit="有流量但不会变现，或者想试试知识付费的人。",
        tags=["引流", "知识付费", "私域"]),
    "f3e959391a7c": dict(
        title="AI 短视频带货与同城爆单", cat="副业变现", cover=5, unlock="ad",
        desc="账号开通、IP 五要素、三秒钩子脚本、拍摄剪辑、付费投放与 ROI 复盘，还有一节专讲合规红线，39 节。",
        intro="从 0 到投放全链路，特别值得看的是「绝对不能碰的合规红线」这一节，能少踩很多坑。",
        fit="做本地生活、同城团购，或者想用付费流量放大短视频的人。",
        tags=["短视频", "同城", "投放"]),
    "f649381ce3f7": dict(
        title="抖音引流创业粉 + AI 工具推广", cat="副业变现", cover=7, unlock="free",
        desc="从 0 拆解在抖音引流创业粉、再用 AI 工具做转化，配课程与资源入口。",
        intro="流程型内容：怎么起号、怎么引流、怎么用 AI 工具承接和转化。",
        fit="想起一个引流号、给后面的项目导流的人。",
        tags=["抖音", "引流", "AI 工具"],
        dirNote="网盘里分「视频课程」和素材两块，按顺序看视频课程即可，素材图可以直接用。"),
    "66e5ccbdf0b3": dict(
        title="陆明明 · AI 超级个体训练营 2.0", cat="技能进阶", cover=6, unlock="ad",
        desc="搭建自己的 AI 大脑（Obsidian + WorkBuddy）、提取写作风格、沉淀素材库、用 SKILL 产出原创文案，17 节。",
        intro="核心是「让 AI 记住你」：个人档案、爆款素材库、写作风格提取，最后用 SKILL 稳定输出。",
        fit="每天要用 AI 写东西、但每次都要重新解释背景的人。",
        tags=["AI", "知识库", "SKILL"]),
    "80d4fb29f9be": dict(
        title="WorkBuddy 职场提效实战（50 节）", cat="技能进阶", cover=1, unlock="ad", featured=True,
        desc="任务管理、做 PPT、Excel 可视化、写文案脚本、管腾讯文档、搭 Skills，全套 50 节，工具+方法+案例。",
        intro="按功能模块推进，每节一个真实任务：做 PPT、画图表、下视频提字幕、管理文档、搭自己的 Skill。",
        fit="天天做表格写材料、想把重复活交给 AI 的职场人。",
        tags=["WorkBuddy", "办公", "AI"]),
    "cb723354e4ef": dict(
        title="经济学原理漫画（全 7 册 PDF）", cat="学习资料", cover=3, unlock="free",
        desc="经济学原理的漫画版，7 册全，PDF 直接在线看，零基础也能读懂。",
        intro="把教材里的概念画成漫画，通勤路上就能翻。7 册齐全，PDF 格式在线看即可。",
        fit="想入门经济学又啃不动教材的人。",
        tags=["PDF", "经济学", "入门"]),
    "83c20efc9928": dict(
        title="小学到初中 1-9 年级教辅资料包", cat="学习资料", cover=3, unlock="free",
        desc="状元大考卷、名师练+考、课堂点睛、点拨训练、金榜行动等十几种教辅，按年级分好可直接打印。",
        intro="按年级和学期分文件夹：1~6 年级、7~9 年级各科的同步练习、单元卷、期末卷都有。",
        fit="家里有小学生初中生，想省下买教辅钱的家长。",
        tags=["教辅", "小学", "初中"]),
    "7488fd720c55": dict(
        title="电工基础自学入门全套教程", cat="技能进阶", cover=8, unlock="ad",
        desc="家装电工、开关插座照明安装、哈工大电工学 136 讲、维修电工实操，从零学电工这一套够用。",
        intro="理论 + 实操两条线：哈工大电工学打底，家装电工和维修电工教手上功夫。",
        fit="想自学电工、考电工证，或者自己装修想看懂线路的人。",
        tags=["电工", "技能", "视频课"]),
    "3c3a214f02e6": dict(
        title="小红书超级个体进化论（3 天直播课）", cat="副业变现", cover=5, unlock="free",
        desc="三天直播课加课包，讲一个人用小红书做超级个体的路径。",
        intro="直播回放 3 天，附带课包。偏思路和方向，适合先建立框架。",
        fit="还没想清楚在小红书做什么方向的人。",
        tags=["小红书", "直播课", "个人 IP"]),
    "0a9839b745cc": dict(
        title="《无限可能》：脑力觉醒到终身学习", cat="学习资料", cover=3, unlock="free",
        desc="吉姆·奎克的书，PDF + EPUB + MOBI + AZW3 四种格式，讲怎么提升学习力、专注力和记忆力。",
        intro="四种格式都有，手机、阅读器、电脑都能看。核心是「学习如何学习」这套方法。",
        fit="觉得自己学得慢、看完就忘的人。",
        tags=["电子书", "学习法", "PDF"]),
    "b9aeba0a9ff5": dict(
        title="即梦 AI 视频制作课（13 节）", cat="技能进阶", cover=6, unlock="ad",
        desc="飞天系列、颜值美女、小橘猫三个案例，分别用即梦、可灵、Vidu、通义万相出图出视频，练手最合适。",
        intro="三个案例拆到底：从写提示词、文生图，到图生视频、换模型对比效果。",
        fit="刚上手 AI 视频，想要现成案例照着练的人。",
        tags=["即梦", "AI 视频", "提示词"]),
    "a7cd71f91ac1": dict(
        title="Codex 跨境电商入门课", cat="技能进阶", cover=1, unlock="ad",
        desc="装插件与技能、搭商品事实库和场景信息库、找参考视频提炼出单逻辑，最后把流程固化成可复用的 Skill。",
        intro="8 节课走完一条跨境内容生产线：建库 → 找参考 → 提炼逻辑 → 做视频 → 迭代 → 封装成 Skill。",
        fit="做跨境电商，想让内容产出提速的人。",
        tags=["Codex", "跨境", "AI"]),
}

# 不放进精品栏目：涉及成人擦边 / 无版权影视 / 两性灰产，小程序审核与流量主风险高
SKIP = {
    "cdbdd1784c0e": "韩国超模合集（擦边）",
    "abb754ffe835": "男人终极王炸训练（壮阳）",
    "2821795ae17e": "林正英电影合集（无版权影视）",
    "eefa3680545e": "各大平台付费视频（盗版影视合集）",
    "7f4405675696": "男性私域项目（含 soul 撩妹教程、TG 频道）",
    "c6dd9ec53cfa": "高段位男士思维（两性话术）",
    "891a095012e8": "闲鱼情感咨询（内含 soul 撩妹教程、TG 频道）",
}

# 这些是网盘里的推广/说明类文件，不进目录
NOISE_RE = re.compile(
    r"(公众号|资源与优惠入口|头条号收益图|永久免费加速器|网赚平台入口|网创平台入口|流量变现平台|"
    r"观看方式|更多资源|先看|思维导图|流程图|画质模糊|电子书库|色粉|原味|^tg频道$|^\d{3}视频课程$)", re.I)

CN_DIGIT = {"一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}


def cn2int(text):
    """把「十二」「二十三」这类中文数字换成整数，认不出返回 None"""
    if not text:
        return None
    if "十" not in text:
        return CN_DIGIT.get(text) if len(text) == 1 else None
    left, _, right = text.partition("十")
    tens = CN_DIGIT.get(left, 1) if left else 1
    ones = CN_DIGIT.get(right, 0) if right else 0
    return tens * 10 + ones


def natural_key(text):
    """把「第5课 / 三、 / 35-151 / 第12章」这类序号变成可比较的数字"""
    t = str(text or "")
    m = re.match(r"^[^\u4e00-\u9fa5]*?第?([一二三四五六七八九十]{1,3})", t)
    if m:
        num = cn2int(m.group(1))
        if num:
            t = "%03d%s" % (num, t[m.end():])
    parts = re.split(r"(\d+)", t)
    return [int(x) if x.isdigit() else x for x in parts]


def clean_name(name):
    s = str(name or "").strip()
    s = re.sub(r"\.(mp4|avi|mkv|ts|flv|wmv|mov|pdf|txt|doc|docx|html|png|jpg|jpeg|epub|mobi|azw3)$", "", s, flags=re.I)
    s = re.sub(r"\[[^\]]*公众号[^\]]*\]", "", s)
    s = re.sub(r"【[^】]*公众号[^】]*】", "", s)
    s = re.sub(r"^\[fuliba[^\]]*\]\s*", "", s, flags=re.I)
    for _ in range(2):
        s = re.sub(r"^\s*\[\d+(?:\.\d+)?\]--", "", s)      # [1.6]--
        s = re.sub(r"^\s*\d{1,3}[-_]\d{1,3}\s*", "", s)     # 4-2 / 35-151
        s = re.sub(r"^\s*\d{1,4}[-_\.、， ]+", "", s)         # 006- / 01.
        s = re.sub(r"^\s*\d{1,3}\s+\d{1,3}\s+", "", s)     # 1 1
        s = re.sub(r"^\s*\d{1,3}[\.、，,]\s*", "", s)        # 6.xxx / 3，xxx
    s = re.sub(r"^(?!\d{1,2}[年月日天岁个节])\d{1,2}(?=[\u4e00-\u9fa5])", "", s)  # 1女装… 这种残留序号
    s = s.strip(" .-_·，,、~")
    s = re.sub(r"_ev$|_\d$", "", s)
    s = re.sub(r"\(\s*[^()]*\s*\)$", "", s)             # 尾部 (1) ([美]xx)
    s = s.strip(" .-_·，,、~")
    s = re.sub(r"\s{2,}", " ", s)
    return s


def pretty_list(entries, limit=10):
    """按原始文件名的自然序排好，再清洗去重（这样章节号不会被打乱）"""
    files = [e for e in entries if not e["dir"]]
    dirs = [e for e in entries if e["dir"]]
    ordered = sorted(files, key=lambda e: natural_key(e["name"])) + \
              sorted(dirs, key=lambda e: natural_key(e["name"]))
    picked, seen = [], set()
    for e in ordered:
        n = clean_name(e["name"])
        if not n or n in seen or len(n) < 3:
            continue
        if NOISE_RE.search(n) or NOISE_RE.search(str(e["name"])):
            continue
        seen.add(n)
        picked.append(n)
        if len(picked) >= limit:
            break
    return picked


def pseudo_views(pid):
    h = int(hashlib.md5(pid.encode()).hexdigest()[:6], 16)
    return 2600 + h % 15000


def main():
    crawl = {r["pwdId"]: r for r in json.load(open(CRAWL, encoding="utf-8"))}
    items, skipped, missing = [], [], []

    order = [k for k in META.keys()]
    for i, pid in enumerate(order):
        if pid in SKIP:
            continue
        rec = crawl.get(pid)
        meta = META[pid]
        if not rec or not rec.get("ok"):
            missing.append(meta["title"])
            continue

        self_names = {clean_name(meta["title"]), clean_name(rec["title"])}
        entries = [e for e in rec["entries"] if clean_name(e["name"]) not in self_names]
        names = pretty_list(entries, 10)
        if not names:
            names = pretty_list([e for e in rec["entries"]], 6) or []
        total = len(entries)
        size_mb = sum(e.get("size") or 0 for e in entries) / 1048576.0
        size_line = ("总容量约 %.1f GB" % (size_mb / 1024)) if size_mb >= 1024 else (
            ("总容量约 %d MB" % size_mb) if size_mb > 0 else "")

        if meta.get("dirNote"):
            dir_lines = meta["dirNote"]
        else:
            dir_lines = "\n".join("%02d. %s" % (n + 1, x) for n, x in enumerate(names)) or "（目录见网盘，点开后按文件夹浏览）"
        foot = "共 %d 个文件" % total
        if size_line:
            foot += "，" + size_line

        content = (
            "【这是什么】\n%s\n\n"
            "【目录抢先看】（%s，这里摘 %d 条）\n%s\n\n"
            "【适合谁】\n%s\n\n"
            "【怎么用】\n夸克网盘打开后先「保存到我的网盘」，视频可以直接在线看，不用等下载；需要反复看的再下载下来。资料整理自公开分享，仅供学习交流，请勿用于商业传播。"
        ) % (meta["intro"], foot, len(names), dir_lines, meta["fit"])

        items.append({
            "id": "c_" + pid,
            "title": meta["title"],
            "category": meta["cat"],
            "coverUrl": "",
            "cover": meta["cover"],
            "unlockType": meta["unlock"],
            "desc": meta["desc"],
            "content": content,
            "netdiskType": "quark",
            "netdiskUrl": rec["url"],
            "netdiskCode": "",
            "views": pseudo_views(pid),
            "tags": meta["tags"],
            "featured": bool(meta.get("featured")),
            "status": 1,
            "sort": 21 + i,
        })

    for pid, why in SKIP.items():
        skipped.append((why, "https://pan.quark.cn/s/" + pid))

    json.dump(items, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    print("生成 %d 条 → %s" % (len(items), OUT))
    from collections import Counter
    print("频道分布:", dict(Counter(x["category"] for x in items)))
    print("解锁方式:", dict(Counter(x["unlockType"] for x in items)))
    if missing:
        print("抓取失败未生成:", missing)
    print("主动排除 %d 条:" % len(skipped))
    for why, url in skipped:
        print("  -", why, url)
    print("\n--- 内容样例 ---\n" + items[0]["content"][:700])


if __name__ == "__main__":
    main()
