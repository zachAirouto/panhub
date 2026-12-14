import { apiRequest } from "../utils/request";
import {
  FALLBACK_CATEGORIES,
  enabledFallbackCourses,
  normalizeCategories,
  type CourseCategory,
  type CourseItem,
} from "../config/courses.data";

export interface CoursesResult {
  categories: CourseCategory[];
  items: CourseItem[];
  /** 数据来自线上接口还是本地兜底 */
  source: "remote" | "fallback";
}

export interface UnlockResult {
  id: string;
  title: string;
  type: string;
  typeLabel: string;
  url: string;
  code: string;
}

/**
 * 拉取「技能学习」课程列表
 *
 * 接口异常时回落到本地兜底数据，保证页面可渲染；前端不需要区分错误类型。
 */
export async function fetchCourses(apiBase: string): Promise<CoursesResult> {
  try {
    const res = await apiRequest<any>({
      apiBase,
      path: "courses",
      method: "GET",
      timeoutMs: 8000,
    });
    const data = res?.data?.data;
    if (data && Array.isArray(data.items)) {
      return {
        categories: normalizeCategories(data.categories ?? data.categoryNames),
        items: data.items as CourseItem[],
        source: "remote",
      };
    }
    return { categories: FALLBACK_CATEGORIES, items: enabledFallbackCourses(), source: "fallback" };
  } catch {
    return { categories: FALLBACK_CATEGORIES, items: enabledFallbackCourses(), source: "fallback" };
  }
}

export const COURSE_CACHE = "panhub.courses.cache";
let catalog: { base: string; until: number; request: Promise<CoursesResult> } | undefined;

/** 首页和精品页共享一次请求。服务端返回空列表也要清掉旧推荐。 */
export function loadCatalog(base: string): Promise<CoursesResult> {
  if (catalog?.base === base && catalog.until > Date.now()) return catalog.request;
  const request = fetchCourses(base).then((res) => {
    if (catalog?.request === request) {
      if (res.source === "remote") {
        try {
          uni.setStorageSync(COURSE_CACHE, res.items);
        } catch {
          // 详情页仍可从接口获取数据。
        }
      } else {
        catalog = undefined;
      }
    }
    return res;
  });
  catalog = { base, until: Date.now() + 60000, request };
  return request;
}

/** 单条详情（分享进入、没有列表缓存时用），失败返回 null 由页面回落到本地兜底 */
export async function fetchCourseDetail(
  apiBase: string,
  id: string
): Promise<CourseItem | null> {
  try {
    const res = await apiRequest<any>({
      apiBase,
      path: `courses/detail?id=${encodeURIComponent(id)}`,
      method: "GET",
      timeoutMs: 8000,
    });
    const data = res?.data?.data;
    return data && data.id ? (data as CourseItem) : null;
  } catch {
    return null;
  }
}

/**
 * 领取网盘链接（看完广告后调用）
 *
 * 列表接口里没有网盘地址，只能通过这里拿。失败返回 null，由页面提示。
 */
export async function unlockCourse(
  apiBase: string,
  id: string
): Promise<UnlockResult | null> {
  try {
    const res = await apiRequest<any>({
      apiBase,
      path: "courses/unlock",
      method: "POST",
      data: { id },
      timeoutMs: 10000,
    });
    const body = res?.data;
    if (body && body.code === 0 && body.data?.url) {
      return body.data as UnlockResult;
    }
    return null;
  } catch {
    return null;
  }
}
