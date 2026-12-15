import { promises as fsp } from "node:fs";
import { join } from "node:path";
import { NETDISK_LABELS, readCourses, type NetdiskType } from "./adminCourses";

/**
 * 自有资源搜索：用户主动搜索时，优先命中自己的网盘链接。
 *
 * 数据源合并两处：
 *   1) data/courses.json —— 后台「精品资源」，有频道/标签/置顶信息
 *   2) data/my-resources.json —— 运营维护的「我的资源」清单（含历史批量链接）
 *
 * 只做本地内存匹配（几百条），不依赖第三方搜索，首页与 SEO 落地页共用同一套判定。
 */

export interface OwnSearchItem {
  title: string;
  platform: string;
  url: string;
  code: string;
  desc: string;
  source: string;
}

function norm(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\u3000_\-·，。、；：,.;:!?！？（）()【】[\]《》"'“”‘’/\\|｜&｜]+/g, "");
}

/** 命中打分：标题完全/包含最高，其次标签，最后描述；低于 15 分视为无关 */
function matchScore(title: string, desc: string, tags: string[], kw: string): number {
  const t = norm(title);
  const d = norm(desc);
  const k = norm(kw);
  if (!k) return 0;

  let score = 0;
  if (t === k) score += 100;
  else if (t.includes(k)) score += 60;

  const tokens = kw
    .split(/[\s\u3000,，、;；\/]+/)
    .map(norm)
    .filter((x) => x.length >= 2);
  for (const tok of tokens) {
    if (t.includes(tok)) score += 30;
    else if (tags.some((tag) => norm(tag).includes(tok))) score += 15;
    else if (d.includes(tok)) score += 8;
  }

  // 没有分词命中时，用 2-gram 兜底（例如「漫剧合集」对「2026漫剧教程大合集」）
  if (!tokens.length && k.length >= 2) {
    let hit = 0;
    let grams = 0;
    for (let i = 0; i + 2 <= k.length; i++) {
      grams += 1;
      if (t.includes(k.slice(i, i + 2)) || d.includes(k.slice(i, i + 2))) hit += 1;
    }
    if (grams && hit / grams >= 0.5) score += 20;
  }
  return score;
}

function safeUrl(value: string, code: string): { url: string; code: string } | null {
  try {
    const u = new URL(value);
    if (!["http:", "https:"].includes(u.protocol)) return null;
    if (u.username || u.password) return null;
    if (u.hostname === "pan.baidu.com" && code && !u.searchParams.has("pwd")) {
      u.searchParams.set("pwd", code);
    }
    // URL 自带 pwd 时以 URL 为准，避免展示与链接不一致的提取码
    return { url: u.href, code: u.searchParams.get("pwd") || code };
  } catch {
    return null;
  }
}

function baiduCodeFromUrl(value: string): string {
  try {
    return new URL(value).searchParams.get("pwd") || "";
  } catch {
    return "";
  }
}

/** 读取「我的资源」清单文件，读不到时当作空（不影响主流程） */
async function readMyResources(): Promise<Array<{ title: string; url: string; platform: string; tags: string[] }>> {
  try {
    const path =
      process.env.PANHUB_MY_RESOURCES_FILE ||
      join(process.cwd(), "data", "my-resources.json");
    const parsed = JSON.parse(await fsp.readFile(path, "utf-8"));
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    return items.filter((x: any) => x && typeof x.title === "string" && typeof x.url === "string");
  } catch {
    return [];
  }
}

/** 搜索自有资源，返回按相关度排序的置顶候选（最多 limit 条） */
export async function searchOwnResources(kw: string, limit = 8): Promise<OwnSearchItem[]> {
  const key = String(kw || "").trim().slice(0, 40);
  if (!key) return [];

  const [courses, mine] = await Promise.all([readCourses(), readMyResources()]);
  const scored: Array<OwnSearchItem & { _score: number }> = [];
  const seen = new Set<string>();

  for (const item of courses.items) {
    if (item.status !== 1 || !item.netdiskUrl) continue;
    const score = matchScore(item.title, item.desc || "", item.tags || [], key);
    if (score < 15) continue;
    const safe = safeUrl(item.netdiskUrl, item.netdiskCode || "");
    if (!safe || seen.has(safe.url)) continue;
    seen.add(safe.url);
    const platform = String(item.netdiskType || "other");
    scored.push({
      title: item.title,
      platform: NETDISK_LABELS[platform as NetdiskType] ? platform : "other",
      url: safe.url,
      code: safe.code,
      desc: item.desc || "",
      source: "5i分享精选",
      _score: score + (item.pinned ? 10 : 0),
    });
  }

  for (const item of mine) {
    const tags = Array.isArray(item.tags) ? item.tags : [];
    const score = matchScore(item.title, "", tags, key);
    if (score < 15) continue;
    const safe = safeUrl(item.url, baiduCodeFromUrl(item.url));
    if (!safe || seen.has(safe.url)) continue;
    seen.add(safe.url);
    const platform = String(item.platform || "other");
    scored.push({
      title: item.title,
      platform: platform === "ali" || platform === "alipan" ? "aliyun" : platform,
      url: safe.url,
      code: safe.code,
      desc: tags.length ? tags.slice(0, 2).join(" · ") : "",
      source: "5i分享精选",
      _score: score,
    });
  }

  scored.sort((a, b) => b._score - a._score);
  return scored.slice(0, limit).map(({ _score, ...rest }) => rest);
}
