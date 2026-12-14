/**
 * 「精品」课程数据的类型定义与本地兜底
 *
 * 真实数据由管理员在网页后台（/manage-5i）维护，存在服务器 data/courses.json，
 * 小程序启动时拉 /api/courses。网络异常或接口未部署时用下面的兜底数据渲染，
 * 保证页面不是空白。
 *
 * 注意：列表接口不下发网盘地址，只有 hasNetdisk 标记。
 * 真实链接由 /api/courses/unlock 在看完广告后返回。
 */

/** 解锁方式：限时免费 / 看广告解锁（不做付费墙、不做分享诱导） */
export type UnlockType = "free" | "ad" | "share" | "vip";

export type NetdiskType =
  | "quark"
  | "baidu"
  | "aliyun"
  | "uc"
  | "xunlei"
  | "115"
  | "other";

/** 频道（分类）：后台可改名、换图标、调顺序、随时关闭 */
export interface CourseCategory {
  id: string;
  name: string;
  icon: string;
  desc: string;
  enabled: boolean;
  sort: number;
}

export interface CourseItem {
  id: string;
  title: string;
  category: string;
  /** 封面图地址，留空时用渐变兜底 */
  coverUrl: string;
  /** 封面渐变编号 1-8 */
  cover: number;
  unlockType: UnlockType;
  desc: string;
  /** 详情页正文，\n 分段 */
  content: string;
  netdiskType: NetdiskType;
  hasNetdisk: boolean;
  views: number;
  tags: string[];
  featured?: boolean;
  /** 是否在所属频道内置顶 */
  pinned?: boolean;
  status: number;
  sort?: number;
}

/** 顶部筛选用的解锁方式元数据（顺序即展示顺序） */
export const UNLOCK_TABS: { key: UnlockType | "all"; label: string; icon: string; color: string }[] = [
  { key: "all", label: "全部", icon: "🗂", color: "#ff4d4f" },
  { key: "free", label: "限时免费", icon: "🎁", color: "#ff9500" },
  { key: "ad", label: "看广告解锁", icon: "🔓", color: "#7c5cff" },
];

export const UNLOCK_LABEL: Record<UnlockType, string> = {
  free: "限时免费",
  ad: "看广告解锁",
  share: "看广告解锁",
  vip: "限时免费",
};

export const NETDISK_LABEL: Record<NetdiskType, string> = {
  quark: "夸克网盘",
  baidu: "百度网盘",
  aliyun: "阿里云盘",
  uc: "UC 网盘",
  xunlei: "迅雷云盘",
  "115": "115 网盘",
  other: "网盘",
};

export const FALLBACK_CATEGORIES: CourseCategory[] = [
  { id: "cat_fuye", name: "副业变现", icon: "💼", desc: "", enabled: true, sort: 1 },
  { id: "cat_chuangye", name: "创业开店", icon: "🏪", desc: "", enabled: true, sort: 2 },
  { id: "cat_jineng", name: "技能进阶", icon: "⚡", desc: "", enabled: true, sort: 3 },
  { id: "cat_english", name: "英语启蒙", icon: "🔤", desc: "", enabled: false, sort: 4 },
  { id: "cat_ziliao", name: "学习资料", icon: "📚", desc: "", enabled: true, sort: 5 },
  { id: "cat_free", name: "免费专区", icon: "🎁", desc: "", enabled: true, sort: 6 },
];

export const FALLBACK_COURSES: CourseItem[] = [
  {
    id: "f001",
    title: "小红书起号全流程：从 0 到 1000 粉的 21 天实操记录",
    category: "副业变现",
    coverUrl: "",
    cover: 1,
    unlockType: "free",
    desc: "账号定位、选题库、封面公式、发布时间，一套照着做就能出第一条爆款的 SOP。",
    content:
      "这套资料来自一个真实跑通的账号，从注册到第一篇破万赞，用了 21 天，全程截图留档。\n\n【第一部分：账号定位】\n定位要回答三个问题：给谁看、解决什么、为什么信你。资料里有一张定位九宫格，填完就知道自己该发什么。\n\n【第二部分：选题库搭建】\n附了一份 200 条的选题模板，按痛点型、对比型、清单型、故事型四类分好，直接套。\n\n【说明】\n资料为 PDF + 表格 + 录屏，共 1.2G，网盘自取，不需要任何费用。",
    netdiskType: "quark",
    hasNetdisk: true,
    views: 12480,
    tags: ["实操", "含模板", "PDF"],
    featured: true,
    status: 1,
  },
  {
    id: "f002",
    title: "Python 数据分析实战：Pandas + 可视化 20 个案例",
    category: "技能进阶",
    coverUrl: "",
    cover: 7,
    unlockType: "free",
    desc: "从环境搭建到真实业务报表，20 个案例把 Pandas 用熟，附全部代码与数据集。",
    content:
      "学 Pandas 最大的问题是看完教程不知道拿来干什么。这份资料用 20 个真实业务场景倒推，每个案例都带着数据集和完整代码。\n\n【基础六讲】\n读取、筛选、分组、合并、透视、时间序列。每讲配 2 个练习。\n\n【实战 14 个案例】\n销售数据清洗、用户留存分析、A/B 实验检验、自动化周报生成。\n\n【说明】\n含 20 个 Jupyter Notebook、6 个数据集。约 400MB。",
    netdiskType: "aliyun",
    hasNetdisk: true,
    views: 18340,
    tags: ["Python", "含代码", "数据集"],
    featured: true,
    status: 1,
  },
  {
    id: "f003",
    title: "无人直播带货：不露脸、不封号的合规玩法拆解",
    category: "副业变现",
    coverUrl: "",
    cover: 2,
    unlockType: "ad",
    desc: "从选品、话术到推流规避，讲清楚无人直播到底怎么做才不会被判违规。",
    content:
      "无人直播不是放个录屏就完事，平台这两年打击力度很大。判违规的核心依据有三条：无真人互动、循环重复素材、诱导性话术。\n\n【第一课】\n区分录播挂机和半无人直播。前者必封，后者是目前唯一稳定的做法。\n\n【第二课：风控】\n哪些行为会触发人工审核、被限流后怎么申诉、账号矩阵怎么隔离。\n\n【说明】\n共 18 节视频 + 1 份文档，约 2.6G。",
    netdiskType: "baidu",
    hasNetdisk: true,
    views: 8930,
    tags: ["视频课", "风控", "选品"],
    featured: false,
    status: 1,
  },
  {
    id: "f004",
    title: "AI 图文带货：数字人口播 + 商品卡全流程",
    category: "副业变现",
    coverUrl: "",
    cover: 3,
    unlockType: "ad",
    desc: "不需要出镜，用数字人做口播视频带货，从生成到发布一条龙。",
    content:
      "数字人口播是目前门槛最低的带货形式，一条视频从脚本到成片 30 分钟能做完。\n\n【工具链】\n文案、配音、数字人、剪辑四个环节，分别给了可用方案与选型建议。\n\n【脚本结构】\n带货视频的黄金结构是痛点 3 秒 + 产品 15 秒 + 对比 8 秒 + 行动 4 秒。\n\n【说明】\n含 12 个提示词、4 份脚本模板、1 个批量剪辑配置文件。约 800MB。",
    netdiskType: "quark",
    hasNetdisk: true,
    views: 15620,
    tags: ["AI", "数字人", "提示词"],
    featured: false,
    status: 1,
  },
  {
    id: "f005",
    title: "简历模板 20 套：技术 / 运营 / 销售 / 应届四个方向",
    category: "免费专区",
    coverUrl: "",
    cover: 6,
    unlockType: "free",
    desc: "Word 与 PDF 双版本，全部可编辑，直接改内容就能投。",
    content:
      "模板这东西网上很多，但大部分排版一改就乱。这 20 套是用 Word 样式做的，改文字不会崩版。\n\n【技术岗】\n重点在项目经历的写法，给了背景、动作、结果、数据四段式示例。\n\n【应届生】\n没有工作经历时怎么填，给了替代方案：课程项目、竞赛、社团、实习。\n\n【说明】\nWord + PDF，约 120MB。个人使用免费，请勿商用转卖。",
    netdiskType: "aliyun",
    hasNetdisk: true,
    views: 32150,
    tags: ["简历", "模板", "可编辑"],
    featured: false,
    status: 1,
  },
  {
    id: "f006",
    title: "设计素材包：2000+ 商用免费字体与图标",
    category: "免费专区",
    coverUrl: "",
    cover: 4,
    unlockType: "ad",
    desc: "全部可商用，附授权说明，做海报、做 PPT、做小程序都能用。",
    content:
      "素材最怕版权问题。这份包里的字体和图标全部是可商用授权，每一类都附了授权原文。\n\n【字体 800+】\n按黑体、宋体、圆体、手写、英文五类分好。\n\n【图标 1200+】\nSVG 格式，可以改颜色和描边粗细。\n\n【说明】\n约 1.6G。可商用不等于可以转卖，请勿二次分发。",
    netdiskType: "baidu",
    hasNetdisk: true,
    views: 29840,
    tags: ["素材", "可商用", "字体"],
    featured: false,
    status: 1,
  },
  {
    id: "f007",
    title: "英语启蒙合集：儿歌 + 自然拼读 + 亲子口语全套",
    category: "英语启蒙",
    coverUrl: "",
    cover: 3,
    unlockType: "ad",
    desc: "0-6 岁英语启蒙路线，儿歌磨耳朵、自然拼读打底、亲子口语日常用，一套走完。",
    content:
      "英语启蒙最容易走错的两步：一上来就背单词，或者只看动画不开口。这套资料按「听—说—读」的顺序排好了，照年龄往上走就行。\n\n【第一步：磨耳朵】\n儿歌 120 首，分晨起、游戏、睡前三个场景，每首配动作示范。\n\n【第二步：自然拼读】\n26 个字母发音 + 常见字母组合，配 60 张可打印卡片。\n\n【第三步：亲子口语】\n日常 8 大场景的固定句式，家长照着念就行，不需要英语基础。\n\n【说明】\n音频 + PDF + 可打印素材，约 2.1G，网盘自取。",
    netdiskType: "quark",
    hasNetdisk: true,
    views: 21860,
    tags: ["0-6岁", "自然拼读", "可打印"],
    featured: true,
    status: 1,
  },
];

/**
 * 兜底数据里「当前启用分类」的资源。
 * 分类被后台关掉后，接口异常回落时也不该把这类资源放出来。
 */
export function enabledFallbackCourses(): CourseItem[] {
  const enabled = new Set(
    FALLBACK_CATEGORIES.filter((c) => c.enabled).map((c) => c.name)
  );
  return FALLBACK_COURSES.filter((i) => enabled.has(i.category));
}

/** 8 套封面渐变，按 cover 编号取，避免依赖外链图片 */
export const COVER_GRADIENTS: string[] = [
  "linear-gradient(150deg, #667eea 0%, #764ba2 100%)",
  "linear-gradient(150deg, #f093fb 0%, #f5576c 100%)",
  "linear-gradient(150deg, #4facfe 0%, #00f2fe 100%)",
  "linear-gradient(150deg, #43e97b 0%, #38f9d7 100%)",
  "linear-gradient(150deg, #fa709a 0%, #fee140 100%)",
  "linear-gradient(150deg, #30cfd0 0%, #330867 100%)",
  "linear-gradient(150deg, #f6d365 0%, #fda085 100%)",
  "linear-gradient(150deg, #ff9a9e 0%, #a18cd1 100%)",
];

export function coverStyle(cover: number): string {
  const idx = Math.min(COVER_GRADIENTS.length - 1, Math.max(0, (cover || 1) - 1));
  return `background:${COVER_GRADIENTS[idx]}`;
}

/** 浏览量缩写：1.2万 / 8932 */
export function formatViews(n: number): string {
  const v = Number(n) || 0;
  if (v >= 10000) return `${(v / 10000).toFixed(1)}万`;
  return String(v);
}

/** 无封面图时，用标题压成两行大字做视觉主体 */
export function coverHeadline(title: string): string {
  const t = String(title || "").replace(/[：:（(].*$/, "").trim();
  return t.slice(0, 12) || "资源";
}

/** 兼容旧接口（纯字符串数组）与新接口（对象数组） */
export function normalizeCategories(raw: unknown): CourseCategory[] {
  if (!Array.isArray(raw)) return FALLBACK_CATEGORIES;
  const out: CourseCategory[] = [];
  const seen = new Set<string>();
  raw.forEach((x, i) => {
    let c: CourseCategory | null = null;
    if (typeof x === "string") {
      const name = x.trim();
      if (name) c = { id: `cat_${i}`, name, icon: "📁", desc: "", enabled: true, sort: i + 1 };
    } else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      const name = String(o.name ?? o.title ?? "").trim();
      if (name) {
        c = {
          id: String(o.id || `cat_${i}`),
          name,
          icon: String(o.icon || "📁"),
          desc: String(o.desc || ""),
          enabled: o.enabled !== false,
          sort: Number(o.sort) || i + 1,
        };
      }
    }
    if (!c || seen.has(c.name)) return;
    seen.add(c.name);
    out.push(c);
  });
  return out.length ? out.sort((a, b) => a.sort - b.sort) : FALLBACK_CATEGORIES;
}
