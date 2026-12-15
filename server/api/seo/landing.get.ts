import { createError, defineEventHandler, getQuery, setHeader } from "h3";
import { getOrCreateSearchService } from "../../core/services";
import { searchOwnResources } from "../../utils/ownSearch";

/**
 * SEO 落地页数据接口 /api/seo/landing?kw=xxx
 *
 * 与 /api/search 的区别：
 *   - 只跑插件源（不跑 TG），结果结构统一，方便服务端渲染成 HTML
 *   - 走更短的 deadline（4s），保证爬虫和首屏用户都能拿到内容
 *   - 自带 10 分钟进程内缓存，重复抓取不重复打上游
 *   - 站点开了密码门（SEARCH_PASSWORD）时直接返回空，不绕过鉴权
 */

interface LandingItem {
  title: string;
  platform: string;
  url: string;
  password: string;
  note: string;
  datetime: string;
  source: string;
}

interface LandingData {
  kw: string;
  total: number;
  items: LandingItem[];
  platforms: Record<string, number>;
  fetchedAt: number;
}

const CACHE_TTL = 10 * 60 * 1000;
const MAX_CACHE = 300;
const cache = new Map<string, LandingData>();

const MAX_ITEMS = 40;

function norm(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\u3000_\-·，。、；：,.;:!?！？（）()【】[\]《》"'“”‘’/\\|]+/g, "");
}

/** 判断一条结果是否真的和关键词相关（上游模糊匹配会掺入无关条目） */
function isRelevant(title: string, kw: string): boolean {
  const t = norm(title);
  const k = norm(kw);
  if (!t || !k) return false;
  if (t.includes(k)) return true;

  const tokens = kw
    .split(/[\s\u3000,，、;；]+/)
    .map(norm)
    .filter((x) => x.length >= 2);
  if (tokens.some((tok) => t.includes(tok))) return true;

  if (k.length >= 2) {
    let hit = 0;
    let grams = 0;
    for (let i = 0; i + 2 <= k.length; i++) {
      grams += 1;
      if (t.includes(k.slice(i, i + 2))) hit += 1;
    }
    if (grams > 0 && hit / grams >= 0.5) return true;
  }
  return false;
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const kw = String(getQuery(event).kw || "")
    .trim()
    .slice(0, 40);

  if (!kw) {
    throw createError({ statusCode: 400, statusMessage: "kw is required" });
  }

  // 有密码门时不允许匿名抓取内容，页面会自动 noindex
  if (config.searchPassword) {
    return { code: 0, data: { kw, total: 0, items: [], platforms: {}, fetchedAt: Date.now() } };
  }

  const key = kw.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CACHE_TTL) {
    setHeader(event, "x-seo-cache", "hit");
    return { code: 0, data: hit };
  }

  let data: LandingData = {
    kw,
    total: 0,
    items: [],
    platforms: {},
    fetchedAt: Date.now(),
  };

  try {
    const service = getOrCreateSearchService(config);
    const resp = await service.search(
      kw,
      undefined,
      12,
      false,
      "results",
      "plugin",
      undefined,
      undefined,
      { __search_deadline_ms: 4000 }
    );

    const seen = new Set<string>();
    const items: LandingItem[] = [];
    const platforms: Record<string, number> = {};
    let relevantTotal = 0;

    for (const r of resp?.results || []) {
      const link = r.links?.[0];
      if (!link?.url || seen.has(link.url)) continue;
      seen.add(link.url);

      // 上游有模糊匹配，会把无关条目也带回来；落地页只保留真正相关的，
      // 否则大量低质页面会被收录，反而伤 SEO
      const title = String(r.title || "");
      if (!isRelevant(title, kw)) continue;
      relevantTotal += 1;

      const platform = link.type || "others";
      platforms[platform] = (platforms[platform] || 0) + 1;
      if (items.length >= MAX_ITEMS) continue;
      items.push({
        title: title.slice(0, 120),
        platform,
        url: link.url,
        password: link.password || "",
        note: String(r.content || "").slice(0, 120),
        datetime: r.datetime || "",
        source: r.source || "",
      });
    }

    data = {
      kw,
      total: relevantTotal,
      items,
      platforms,
      fetchedAt: Date.now(),
    };
  } catch {
    // 上游失败不影响页面渲染，返回空结果由页面降级处理
  }

  // 自有资源置顶：用户主动搜索时先看到自己的网盘链接（第三方失败时也照常展示）
  try {
    const own = await searchOwnResources(kw, 8);
    if (own.length) {
      const ownItems: LandingItem[] = own.map((o) => ({
        title: o.title,
        platform: o.platform,
        url: o.url,
        password: o.code,
        note: o.source,
        datetime: "",
        source: o.source,
      }));
      const ownUrls = new Set(ownItems.map((x) => x.url));
      const rest = data.items.filter((x) => !ownUrls.has(x.url));
      data.items = [...ownItems, ...rest].slice(0, MAX_ITEMS);
      data.total += own.length;
      for (const o of own) {
        data.platforms[o.platform] = (data.platforms[o.platform] || 0) + 1;
      }
    }
  } catch {
    // 自有资源读取失败不影响第三方结果
  }

  if (cache.size >= MAX_CACHE) {
    const oldest = [...cache.entries()].sort(
      (a, b) => a[1].fetchedAt - b[1].fetchedAt
    )[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(key, data);

  setHeader(event, "x-seo-cache", "miss");
  return { code: 0, data };
});
