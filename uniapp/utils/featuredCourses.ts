import type { CourseItem, UnlockType } from "../config/courses.data";

export function needsCourseAd(type: UnlockType) {
  return type === "ad" || type === "share";
}

/** 与 /api/courses 一致的展示顺序：置顶 → 精选 → sort → 浏览量 */
function byOrder(a: CourseItem, b: CourseItem): number {
  if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
  if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
  const sa = a.sort ?? 999;
  const sb = b.sort ?? 999;
  if (sa !== sb) return sa - sb;
  return b.views - a.views;
}

/**
 * 首页「今日精品」的 3 条。
 *
 * 优先听后台的：勾了「精选」的资源按后台顺序直接取前 3 —— 勾几条就展示几条，
 * 顺序由「置顶 / 上移下移」决定，不再按天轮换。
 *
 * 不足 3 条时才走补位：先保证有一条免费入口（别让第一屏全是广告），
 * 再按分类去重、按天轮换，让新加的资源也有机会露脸。
 */
export function featuredCourses(items: CourseItem[], today = new Date()): CourseItem[] {
  const available = items.filter((it) => it.status === 1 && it.hasNetdisk && it.id && it.title);
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000;

  // 1) 后台明确精选的：按后台顺序取，同一分类只取一条（避免首页三张全是一个频道）
  const picks: CourseItem[] = [];
  const categories = new Set<string>();
  for (const it of available.filter((x) => x.featured).sort(byOrder)) {
    if (categories.has(it.category)) continue;
    picks.push(it);
    categories.add(it.category);
    if (picks.length === 3) break;
  }

  // 2) 三条全是「看广告领取」时，让出最后一个位置换一条免费入口：
  //    第一屏三张全是广告，新用户基本会直接退出。
  if (picks.length && picks.every((it) => needsCourseAd(it.unlockType))) {
    const free = available.filter((it) => !needsCourseAd(it.unlockType));
    if (free.length) {
      const first = free[day % free.length]!;
      picks.pop();
      picks.unshift(first);
      categories.add(first.category);
    }
  }
  if (picks.length >= 3) return picks.slice(0, 3);

  // 3) 不足 3 条再补位：先按分类去重，再放开去重兜底
  const rest = available.filter((it) => !picks.includes(it)).sort(byOrder);
  const rotate = (pool: CourseItem[]) => {
    if (!pool.length) return [];
    const start = day % pool.length;
    return pool.slice(start).concat(pool.slice(0, start));
  };

  for (const it of rotate(rest)) {
    if (categories.has(it.category)) continue;
    picks.push(it);
    categories.add(it.category);
    if (picks.length === 3) return picks;
  }
  for (const it of rotate(rest)) {
    if (!picks.includes(it)) picks.push(it);
    if (picks.length === 3) return picks;
  }
  return picks;
}
