import type { CourseItem, UnlockType } from "../config/courses.data";

export function needsCourseAd(type: UnlockType) {
  return type === "ad" || type === "share";
}

/** 有免费内容时保留一个低门槛入口，其余按后台推荐与分类轮换。 */
export function featuredCourses(items: CourseItem[], today = new Date()): CourseItem[] {
  const available = items.filter((it) => it.status === 1 && it.hasNetdisk && it.id && it.title);
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000;
  const picks: CourseItem[] = [];
  const categories = new Set<string>();
  const free = available.filter((it) => !needsCourseAd(it.unlockType));
  const featuredFree = free.filter((it) => it.featured);
  const firstPool = featuredFree.length ? featuredFree : free;
  if (firstPool.length) {
    const first = firstPool[day % firstPool.length]!;
    picks.push(first);
    categories.add(first.category);
  }
  for (const flag of [true, false]) {
    const pool = available.filter((it) => !!it.featured === flag && !picks.includes(it));
    if (!pool.length) continue;
    const start = day % pool.length;
    const ordered = pool.slice(start).concat(pool.slice(0, start));
    for (const it of ordered) {
      if (categories.has(it.category)) continue;
      picks.push(it);
      categories.add(it.category);
      if (picks.length === 3) return picks;
    }
    for (const it of ordered) {
      if (!picks.includes(it)) picks.push(it);
      if (picks.length === 3) return picks;
    }
  }
  return picks;
}
