import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { coursesFile } from "./adminCourses";

/**
 * 「最近搜索」的轻量存储
 *
 * 以前这份数据由备用站上一个独立的 Python 服务（4003 端口）维护，
 * 主站没有对应路由，小程序切到主域名后 /api/recent-searches 一直 404，
 * 首页「最近搜索」永远是空的。这里把读写收到 Nitro 里，两站自洽，
 * 文件跟 courses.json 放同一个挂载目录（容器重建不丢）。
 *
 * - 只保留最近 300 条，按最后一次搜索时间倒序
 * - 词长限 32，压掉多余空白
 * - 命中违规词直接丢弃，不给「最近搜索」这个公开展示位留风险
 */

export interface RecentTerm {
  term: string;
  lastSearched: number;
}

const MAX_STORED = 300;
const MAX_TERM_LEN = 32;

const FORBIDDEN = [
  /政治|暴力|色情|赌博|毒品/i,
  /fuck|shit|bitch/i,
  // 「最近搜索」是首页公开展示位：影视剧、盗版、擦边词一律不进，
  // 搜索功能本身不受影响，只是不把这类词挂到门面上。
  /电影|电视剧|综艺|动漫|番剧|美剧|韩剧|日剧|泰剧|纪录片|全集|未删减|磁力|种子|torrent|在线看|枪版/i,
];

function storeFile(): string {
  return (
    process.env.PANHUB_RECENT_FILE ||
    join(dirname(coursesFile()), "recent-searches.json")
  );
}

/** 清洗一个搜索词，不合格返回空串 */
export function cleanTerm(input: unknown): string {
  const t = String(input ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TERM_LEN);
  if (!t) return "";
  if (FORBIDDEN.some((re) => re.test(t))) return "";
  return t;
}

let cache: RecentTerm[] | null = null;
/** 写盘串行：并发上报时不要互相覆盖 */
let writeQueue: Promise<void> = Promise.resolve();

async function load(): Promise<RecentTerm[]> {
  if (cache) return cache;
  try {
    const raw = await readFile(storeFile(), "utf-8");
    const data = JSON.parse(raw);
    const items = Array.isArray(data?.items) ? data.items : [];
    cache = items
      .filter((x: any) => x && typeof x.term === "string" && x.term)
      .map((x: any) => ({
        term: String(x.term),
        lastSearched: Number(x.lastSearched) || 0,
      }))
      .slice(0, MAX_STORED);
  } catch {
    cache = [];
  }
  return cache;
}

/** 最近搜索词，按时间倒序；limit 上限 50 */
export async function readRecentTerms(limit = 50): Promise<RecentTerm[]> {
  const list = await load();
  const n = Math.max(1, Math.min(50, Math.floor(Number(limit) || 50)));
  return list.slice(0, n);
}

/** 记录一次搜索词；被过滤掉返回 false */
export async function recordRecentTerm(input: unknown): Promise<boolean> {
  const term = cleanTerm(input);
  if (!term) return false;

  const list = await load();
  const now = Date.now();
  const next = [{ term, lastSearched: now }, ...list.filter((x) => x.term !== term)].slice(
    0,
    MAX_STORED
  );
  cache = next;

  writeQueue = writeQueue
    .then(async () => {
      const file = storeFile();
      await mkdir(dirname(file), { recursive: true });
      const tmp = `${file}.tmp-${process.pid}`;
      await writeFile(tmp, JSON.stringify({ updatedAt: now, items: next }, null, 2), "utf-8");
      await rename(tmp, file);
    })
    .catch(() => {});

  await writeQueue;
  return true;
}
