/**
 * 「我的资源库」——小程序内置的本人网盘分享索引。
 *
 * 设计原则：
 *  - 纯本地静态匹配，不请求任何接口，不改动搜索请求参数与后端返回。
 *  - 搜索时把命中结果作为一个独立分组插到最前面，其它分组原样保留。
 *  - 内置基线由 scripts/build-my-resources.mjs 生成；用户可在「我的资源」
 *    页面粘贴新清单，追加或覆盖后存在本机 storage。
 */
import { MY_RESOURCES, type MyResourceItem } from "../config/myResources.data";
import type { MergedLinkItem, MergedLinks } from "../types/api";
import { getJson, setJson } from "./storage";
import { isViolatingText } from "./complianceFilter";

const CUSTOM_KEY = "panhub_uni.myResourcesCustom";
const SAFE_KEY = "panhub_uni.myResourcesSafeMode";
const REMOTE_KEY = "panhub_uni.myResourcesRemote";

export type ImportMode = "append" | "replace";

export interface RemoteResourceState {
  items: MyResourceItem[];
  version: number;
  updatedAt: number;
}

/** 网页端管理员更新后缓存到本地；接口失败时保留上一份，不把清单清空 */
export function applyRemoteMyResources(
  remote: { items: MyResourceItem[]; version?: number; updatedAt?: number } | null
): boolean {
  if (!remote || !Array.isArray(remote.items) || remote.items.length === 0) return false;
  // 合规过滤：网站侧数据不动，小程序端入库时拦截违规标题，避免复审再判违规
  const items = remote.items.filter(
    (i) =>
      i &&
      typeof i.url === "string" &&
      /^https?:\/\//i.test(i.url) &&
      !isViolatingText(i.title)
  );
  if (!items.length) return false;
  setJson<RemoteResourceState>(REMOTE_KEY, {
    items,
    version: Number(remote.version || 0),
    updatedAt: Number(remote.updatedAt || 0),
  });
  return true;
}

export function getRemoteMyResources(): MyResourceItem[] {
  const st = getJson<RemoteResourceState | null>(REMOTE_KEY, null);
  return st && Array.isArray(st.items) && st.items.length ? st.items : [];
}

export function getRemoteMeta(): { version: number; updatedAt: number } {
  const st = getJson<RemoteResourceState | null>(REMOTE_KEY, null);
  return { version: Number(st?.version || 0), updatedAt: Number(st?.updatedAt || 0) };
}

export interface CustomResourceState {
  items: MyResourceItem[];
  mode: ImportMode;
  updatedAt?: string;
}

/**
 * 默认安全模式：只影响「我的资源」这一路新增数据，不删接口返回的任何结果。
 * 命中敏感标题的条目不主动展示；可在「我的资源」页一键关闭全部展示。
 */
const UNSAFE_TITLE_RE =
  /写真|擦边|洗头|超模|房中术|坏男孩|强肾|高段位男士|蠢沫沫|坂坂白|封疆疆|情感咨询|私域项目|切片爆单|男人终极|可甜资源|诉讼|FLAC|Hi-Res|无损音乐|车载U盘|网易云评论|周杰伦生涯|五月天音乐|刀郎出道|林正英电影|权利的游戏|瑞克和莫蒂|指环王|各大平台付费视频|蓝光|剧场版|电视剧|综艺|1080P|4K|HDR|韩剧|日剧|美剧/i;

/** 合规整改后安全模式强制开启，不再允许用户手动关闭（避免全量违规展示被复审判定） */
export function getSafeMode(): boolean {
  return true;
}

/** 保留接口兼容，但不再生效 */
export function setSafeMode(_on: boolean): void {
  void _on;
}

export function isUnsafeMyResource(item: MyResourceItem): boolean {
  return UNSAFE_TITLE_RE.test(String(item?.title || ""));
}

/** 当前生效的资源清单：远程清单（或内置基线）+ 历史本机导入（去重，旧数据不删） */
export function getEffectiveMyResources(): MyResourceItem[] {
  const remote = getRemoteMyResources();
  const base = remote.length ? [...remote] : [...MY_RESOURCES];
  const st = getJson<CustomResourceState | null>(CUSTOM_KEY, null);
  if (!st || !Array.isArray(st.items) || st.items.length === 0) return base;
  if (st.mode === "replace") return st.items;
  const seen = new Set(base.map((i) => i.url));
  const extra = st.items.filter(
    (i) => i && typeof i.url === "string" && i.url && !seen.has(i.url)
  );
  return [...base, ...extra];
}

/** 合规过滤：内置基线、远程清单、本机导入一律拦截违规标题，不可关闭 */
export function getDisplayableMyResources(): MyResourceItem[] {
  return getEffectiveMyResources().filter(
    (i) => !isUnsafeMyResource(i) && !isViolatingText(i.title)
  );
}

export function getCustomState(): CustomResourceState | null {
  const st = getJson<CustomResourceState | null>(CUSTOM_KEY, null);
  return st && Array.isArray(st.items) ? st : null;
}

export function getMyResourceStats(): {
  builtin: number;
  custom: number;
  total: number;
  displayable: number;
  hidden: number;
  mode: ImportMode;
} {
  const st = getCustomState();
  const custom = st?.items?.length || 0;
  const total = getEffectiveMyResources().length;
  const displayable = getDisplayableMyResources().length;
  const remote = getRemoteMyResources();
  return {
    builtin: remote.length ? remote.length : MY_RESOURCES.length,
    custom,
    total,
    displayable,
    hidden: total - displayable,
    mode: st?.mode || "append",
  };
}

const LINK_RE = /https?:\/\/[^\s\t"'<>，,；;)]+/gi;

/** 解析用户粘贴的清单：每行「标题 + 链接」，多列时取第一列作标题 */
export function parseResourceText(text: string): MyResourceItem[] {
  const out: MyResourceItem[] = [];
  const seen = new Set<string>();
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    LINK_RE.lastIndex = 0;
    const found = line.match(LINK_RE);
    if (!found || !found.length) continue;
    const url = found[0].replace(/[，,；;。、]+$/, "").trim();
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    let head = line.slice(0, line.indexOf(url)).replace(/<user_query>/g, "").trim();
    head = (head.split(/\t+/)[0] || head).trim();
    if (head.length > 60) {
      const parts = head.split(/[，,。；;]/).map((s) => s.trim()).filter(Boolean);
      if (parts.length) head = parts[parts.length - 1];
    }
    const title = (head || url).slice(0, 120);
    seen.add(url);
    const platform = /pan\.quark\.cn/.test(url)
      ? "quark"
      : /pan\.baidu\.com/.test(url)
        ? "baidu"
        : /alipan\.com/.test(url)
          ? "aliyun"
          : "others";
    out.push({ title, url, platform, tags: ["自建"] });
  }
  return out;
}

/** 导入粘贴清单；返回新增条数与当前总数 */
export function importMyResourcesText(
  text: string,
  mode: ImportMode
): { added: number; total: number } {
  const items = parseResourceText(text);
  if (!items.length) return { added: 0, total: getEffectiveMyResources().length };
  const state: CustomResourceState = {
    items,
    mode,
    updatedAt: new Date().toISOString(),
  };
  setJson(CUSTOM_KEY, state);
  return { added: items.length, total: getEffectiveMyResources().length };
}

export function clearCustomMyResources(): void {
  const empty: CustomResourceState = { items: [], mode: "append" };
  setJson(CUSTOM_KEY, empty);
}

/* ---------------- 搜索匹配 ---------------- */

function normalize(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[\s\u3000_\-·，。、；：,.;:!?！？（）()【】[\]《》"'“”‘’/\\|]+/g, "");
}

function splitTokens(kw: string): string[] {
  return String(kw || "")
    .split(/[\s\u3000,，、;；]+/)
    .map(normalize)
    .filter((t) => t.length > 0);
}

function gramCoverage(text: string, token: string): number {
  if (token.length < 2) return 0;
  let hit = 0;
  let grams = 0;
  for (let i = 0; i + 2 <= token.length; i++) {
    grams += 1;
    if (text.includes(token.slice(i, i + 2))) hit += 1;
  }
  return grams ? hit / grams : 0;
}

/** 打分：整串标题命中 130 > 逐词标题 100 > 标签 80 > 双字覆盖 60 */
export function scoreMyResource(item: MyResourceItem, keyword: string): number {
  const title = normalize(item.title);
  const tags = normalize((item.tags || []).join(" "));
  const whole = normalize(keyword);
  if (!whole) return 0;
  let best = 0;
  if (whole.length > 1 && title.includes(whole)) best = 130;
  if (whole.length > 1 && tags.includes(whole)) best = Math.max(best, 110);

  const ts = splitTokens(keyword);
  if (ts.length) {
    let sum = 0;
    let allHit = true;
    for (const t of ts) {
      let s = 0;
      if (title.includes(t)) s = 100;
      else if (tags.includes(t)) s = 80;
      else s = gramCoverage(title, t) * 60;
      if (s === 0) allHit = false;
      sum += s;
    }
    best = Math.max(best, sum / ts.length + (allHit && ts.length > 1 ? 20 : 0));
  }
  return best;
}

const MIN_SCORE = 50;

/** 返回按相关度排序的自有资源命中结果 */
export function searchMyResources(keyword: string, limit = 30): MergedLinkItem[] {
  if (!String(keyword || "").trim()) return [];
  const rows = getDisplayableMyResources()
    .map((item) => ({ item, score: scoreMyResource(item, keyword) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return rows.map(({ item }) => ({
    url: item.url,
    note: item.title,
    source: "精选资源",
    datetime: "",
  }));
}

/**
 * 把自有资源命中项作为独立分组插到结果最前面。
 * 合规整改：第三方分组里标题命中违规词的条目一条不展示（侵权/擦边/付费资源），
 * 其余条目原样保留，不改写链接与来源。
 */
export function mergeMyResourcesFirst(
  merged: MergedLinks,
  keyword: string
): MergedLinks {
  const out: MergedLinks = {};
  // 自有资源命中项置顶
  const hits = searchMyResources(keyword);
  if (hits.length) out.mine = hits;
  // 第三方分组做合规过滤，无论自有资源是否命中都生效
  for (const [key, list] of Object.entries(merged || {})) {
    if (key === "mine") continue;
    out[key] = Array.isArray(list)
      ? list.filter((item) => item && !isViolatingText(item.note))
      : list;
  }
  return out;
}

/** 首页/其它页面展示用的精选资源（取可展示清单的前 N 条） */
export function featuredMyResources(limit = 3): MergedLinkItem[] {
  return getDisplayableMyResources()
    .filter((i) => !/^video_|^__UNI__|^\d+$/.test(i.title))
    .slice(0, limit)
    .map((i) => ({ url: i.url, note: i.title, source: "精选资源", datetime: "" }));
}
