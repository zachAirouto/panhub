import { promises as fsp } from "node:fs";
import { dirname, join } from "node:path";

/**
 * 「技能学习」课程数据的公共逻辑
 *
 * - 存储：data/courses.json（纯 JSON 文件，不用数据库，几百条足够）
 * - 后台写入走 /api/admin/courses，鉴权复用 adminResources 的 tokenMatches
 * - 小程序 / 网页前台只读 /api/courses，只返回已上架条目
 * - 网盘链接不随列表下发，必须走 /api/courses/unlock 领取（看广告后才有）
 */

/** 解锁方式：限时免费 / 解锁有奖 / 分享有奖 / VIP专享 */
export type UnlockType = "free" | "ad" | "share" | "vip";

/** 频道 id → 对外 slug（网页端 /channels/{slug} 与 sitemap 共用，避免两处漂移） */
export const WEB_CHANNEL_ALIASES: Record<string, string> = {
  cat_ai: "ai",
  cat_men: "men",
  cat_fuye: "side",
  cat_chuangye: "business",
};

export const UNLOCK_TYPES: UnlockType[] = ["free", "ad", "share", "vip"];

export const UNLOCK_LABELS: Record<UnlockType, string> = {
  free: "限时免费",
  ad: "解锁有奖",
  share: "分享有奖",
  vip: "VIP专享",
};

/** 网盘类型，前端按类型显示图标与文案 */
export type NetdiskType =
  | "quark"
  | "baidu"
  | "aliyun"
  | "uc"
  | "xunlei"
  | "115"
  | "other";

export const NETDISK_TYPES: NetdiskType[] = [
  "quark",
  "baidu",
  "aliyun",
  "uc",
  "xunlei",
  "115",
  "other",
];

export const NETDISK_LABELS: Record<NetdiskType, string> = {
  quark: "夸克网盘",
  baidu: "百度网盘",
  aliyun: "阿里云盘",
  uc: "UC 网盘",
  xunlei: "迅雷云盘",
  "115": "115 网盘",
  other: "网盘",
};

/** 对前台下发的课程（已剔除网盘地址与提取码） */
export interface CourseItem {
  id: string;
  title: string;
  /** 分类名，取值来自顶层的 categories */
  category: string;
  /** 封面图地址，留空时前端用渐变兜底，避免依赖外链图 */
  coverUrl: string;
  /** 封面渐变编号 1-8，coverUrl 为空时使用 */
  cover: number;
  /** 解锁方式 */
  unlockType: UnlockType;
  /** 一句话卖点，卡片和详情页顶部使用 */
  desc: string;
  /** 详情页正文，换行分段 */
  content: string;
  /** 网盘类型 */
  netdiskType: NetdiskType;
  /** 是否有网盘链接（真实地址不下发，领取接口才返回） */
  hasNetdisk: boolean;
  /** 浏览量 */
  views: number;
  tags: string[];
  /** 是否在首页主推位 */
  featured?: boolean;
  /** 是否在所属频道内置顶（置顶的排在频道最前，其次才看 sort） */
  pinned?: boolean;
  /** 1 上架，0 下架 */
  status: number;
  sort?: number;
  /** 兼容旧字段：不再展示价格，保留避免老数据丢失 */
  price?: number;
  originPrice?: number;
  sales?: number;
  link?: string;
}

/** 完整的存储条目（含网盘明文，只给后台和领取接口用） */
export interface CourseRecord extends CourseItem {
  netdiskUrl: string;
  netdiskCode: string;
}

/**
 * 分类 = 前台的一个「频道」。
 *
 * 以前是纯字符串数组，现在是对象，后台可以随时改名、换图标、调顺序、
 * 或者把整个频道关掉（enabled=false）。关掉后该频道连同下面的资源
 * 都不会出现在 /api/courses 里，链接自然失效，但数据仍然保留在磁盘上，
 * 随时可以再打开。
 */
export interface CourseCategory {
  /** 稳定标识，改名不会变，后台用它定位 */
  id: string;
  /** 展示名，同时是 item.category 的外键 */
  name: string;
  /** 频道图标（emoji），前台分类胶囊用 */
  icon: string;
  /** 一句话说明，留空则不展示 */
  desc: string;
  /** 是否在前台展示，false = 整个频道下架 */
  enabled: boolean;
  webEnabled?: boolean;
  /** 排序，越小越靠前 */
  sort: number;
}

export interface CoursesFile {
  version: number;
  updatedAt: number;
  categories: CourseCategory[];
  items: CourseRecord[];
}

/** 首次部署 / 文件损坏时的默认频道 */
export const DEFAULT_CATEGORIES: CourseCategory[] = [
  { id: "cat_fuye", name: "副业变现", icon: "💼", desc: "", enabled: true, sort: 1 },
  { id: "cat_chuangye", name: "创业开店", icon: "🏪", desc: "", enabled: true, sort: 2 },
  { id: "cat_jineng", name: "技能进阶", icon: "⚡", desc: "", enabled: true, sort: 3 },
  { id: "cat_english", name: "英语启蒙", icon: "🔤", desc: "", enabled: true, sort: 4 },
  { id: "cat_ziliao", name: "学习资料", icon: "📚", desc: "", enabled: true, sort: 5 },
  { id: "cat_free", name: "免费专区", icon: "🎁", desc: "", enabled: true, sort: 6 },
];

/** 新频道默认给的图标，按名字猜，猜不到用 📁 */
const CATEGORY_ICON_HINTS: Record<string, string> = {
  副业变现: "💼",
  创业开店: "🏪",
  技能进阶: "⚡",
  英语启蒙: "🔤",
  学习资料: "📚",
  免费专区: "🎁",
  设计素材: "🎨",
  编程开发: "💻",
  职场办公: "📊",
  考试考证: "📝",
};

export function defaultCategories(): CourseCategory[] {
  return DEFAULT_CATEGORIES.map((x) => ({ ...x }));
}

export function coursesFile(): string {
  return (
    process.env.PANHUB_COURSES_FILE ||
    join(process.cwd(), "data", "courses.json")
  );
}

function emptyFile(): CoursesFile {
  return {
    version: 3,
    updatedAt: Date.now(),
    categories: defaultCategories(),
    items: [],
  };
}

/** 由名字派生一个稳定 id，老数据（纯字符串分类）迁移时用 */
function catIdFromName(name: string): string {
  const hit = DEFAULT_CATEGORIES.find((x) => x.name === name);
  if (hit) return hit.id;
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 1000000007;
  return `cat_${h.toString(36)}`;
}

/** 单个分类规范化：既接受旧格式的字符串，也接受对象 */
export function normalizeCategory(input: unknown, index = 0): CourseCategory | null {
  if (typeof input === "string") {
    const name = str(input, 20);
    if (!name) return null;
    return {
      id: catIdFromName(name),
      name,
      icon: CATEGORY_ICON_HINTS[name] || "📁",
      desc: "",
      enabled: true,
      sort: index + 1,
    };
  }
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const name = str(raw.name ?? raw.title ?? raw.category, 20);
  if (!name) return null;
  return {
    id: str(raw.id, 40) || catIdFromName(name),
    name,
    icon: str(raw.icon, 4) || CATEGORY_ICON_HINTS[name] || "📁",
    desc: str(raw.desc, 60),
    enabled: !(raw.enabled === false || raw.enabled === 0 || raw.enabled === "false"),
    webEnabled: raw.webEnabled === true,
    sort: Math.round(num(raw.sort, index + 1)),
  };
}

/** 批量规范化：去重（按名字）、补 sort、按 sort 稳定排序 */
export function normalizeCategories(list: unknown): CourseCategory[] {
  if (!Array.isArray(list)) return defaultCategories();
  const seen = new Set<string>();
  const out: CourseCategory[] = [];
  list.forEach((x, i) => {
    const c = normalizeCategory(x, i);
    if (!c || seen.has(c.name)) return;
    seen.add(c.name);
    out.push(c);
  });
  if (!out.length) return defaultCategories();
  return out
    .map((c, i) => ({ ...c, sort: Number.isFinite(c.sort) ? c.sort : i + 1 }))
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
}

export async function readCourses(): Promise<CoursesFile> {
  try {
    const raw = await fsp.readFile(coursesFile(), "utf-8");
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const categories = normalizeCategories(parsed?.categories);
    return {
      version: Number(parsed?.version || 1),
      updatedAt: Number(parsed?.updatedAt || Date.now()),
      categories,
      items: items
        .map((x: unknown) => normalizeCourse(x))
        .filter((x): x is CourseRecord => !!x),
    };
  } catch {
    return emptyFile();
  }
}

/** 原子写入：先写临时文件再 rename，避免写入中断留下半个 JSON */
export async function writeCourses(data: CoursesFile): Promise<void> {
  const file = coursesFile();
  await fsp.mkdir(dirname(file), { recursive: true });
  const payload: CoursesFile = {
    version: Math.max(3, Number(data.version || 3)),
    updatedAt: Date.now(),
    categories: normalizeCategories(data.categories),
    items: data.items,
  };
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  await fsp.writeFile(tmp, JSON.stringify(payload, null, 2), "utf-8");
  await fsp.rename(tmp, file);
}

function str(v: unknown, max = 200): string {
  return String(v ?? "").trim().slice(0, max);
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toUnlockType(v: unknown): UnlockType {
  const s = String(v ?? "").trim();
  return (UNLOCK_TYPES as string[]).includes(s) ? (s as UnlockType) : "free";
}

function toNetdiskType(v: unknown): NetdiskType {
  const s = String(v ?? "").trim().toLowerCase();
  return (NETDISK_TYPES as string[]).includes(s) ? (s as NetdiskType) : "other";
}

/** 规范化单条课程，非法条目返回 null 由调用方过滤 */
export function normalizeCourse(input: unknown): CourseRecord | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const title = str(raw.title, 120);
  if (!title) return null;

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => str(t, 16)).filter(Boolean).slice(0, 4)
    : String(raw.tags || "")
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4);

  const cover = Math.min(8, Math.max(1, Math.round(num(raw.cover, 1))));

  const netdiskUrl = str(raw.netdiskUrl ?? raw.link, 500);
  const netdiskCode = str(raw.netdiskCode, 20);

  return {
    id: str(raw.id, 40) || `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    category: str(raw.category, 20) || DEFAULT_CATEGORIES[0].name,
    coverUrl: str(raw.coverUrl, 500),
    cover,
    unlockType: toUnlockType(raw.unlockType),
    desc: str(raw.desc, 300),
    content: str(raw.content, 4000),
    netdiskType: toNetdiskType(raw.netdiskType),
    hasNetdisk: !!netdiskUrl,
    netdiskUrl,
    netdiskCode,
    views: Math.max(0, Math.round(num(raw.views, 0))),
    tags,
    featured: raw.featured === true || raw.featured === "true" || raw.featured === 1,
    pinned: raw.pinned === true || raw.pinned === "true" || raw.pinned === 1,
    status: num(raw.status, 1) === 0 ? 0 : 1,
    sort: Math.round(num(raw.sort, 999)),
    price: Math.max(0, Math.round(num(raw.price, 0))) || undefined,
    originPrice: Math.max(0, Math.round(num(raw.originPrice, 0))) || undefined,
    sales: Math.max(0, Math.round(num(raw.sales, 0))) || undefined,
    link: str(raw.link, 500) || undefined,
  };
}

/** 剔掉网盘明文，前台只能看到「有没有链接」，拿不到地址 */
/**
 * 封面 URL 的缓存版本位。
 *
 * 2026-12 之前 /uploads/* 被全局 SWR 缓存包着，上传瞬间的空响应（2 字节 `{}`）
 * 被浏览器/微信按 immutable 存了一年，服务端修好后老客户端也不会再去要图。
 * 这里统一加个版本参数换一批新 URL，旧坏缓存自然失效。
 * 换图时文件名本身是内容哈希，不需要每次改这个值。
 */
const COVER_REV = 2;

function versionedCover(url: unknown): string {
  const u = String(url || "").trim();
  if (!u.startsWith("/uploads/")) return u;
  return u.includes("?") ? u : `${u}?v=${COVER_REV}`;
}

export function maskCourse(item: CourseRecord): CourseItem {
  const { netdiskUrl, netdiskCode, ...rest } = item;
  return {
    ...rest,
    coverUrl: versionedCover(rest.coverUrl),
    hasNetdisk: !!netdiskUrl,
  };
}

/** 前台可见分类：只给开着的，按 sort 排序 */
export function publicCategories(file: CoursesFile): CourseCategory[] {
  return file.categories
    .filter((c) => c.enabled)
    .slice()
    .sort((a, b) => a.sort - b.sort);
}

/**
 * 展示顺序：置顶 → 首页推荐 → sort → 浏览量。
 *
 * 置顶和 sort 是两个维度：后台「置顶」用于把某条钉在频道最前，
 * 「上移/下移」只改 sort。两者都相同时才按浏览量兜底。
 */
export function compareCourseOrder(a: CourseItem, b: CourseItem): number {
  if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
  if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
  const sa = a.sort ?? 999;
  const sb = b.sort ?? 999;
  if (sa !== sb) return sa - sb;
  return b.views - a.views;
}

/** 前台可见条目：只上架，且所属频道处于开启状态；按置顶 + featured + sort + 浏览量排序 */
export function publicCourses(file: CoursesFile): CourseItem[] {
  const open = new Set(publicCategories(file).map((c) => c.name));
  return file.items
    .filter((x) => x.status === 1 && open.has(x.category))
    .sort(compareCourseOrder)
    .map(maskCourse);
}

/** 后台可见条目：包含网盘明文，用于编辑 */
export function adminCourses(file: CoursesFile): CourseRecord[] {
  return [...file.items].sort(compareCourseOrder);
}
