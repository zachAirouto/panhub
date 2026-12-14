import {
  adminCourses,
  defaultCategories,
  normalizeCategories,
  normalizeCourse,
  readCourses,
  writeCourses,
  type CourseRecord,
} from "../../utils/adminCourses";
import { tokenMatches } from "../../utils/adminResources";
import { mirrorCourses } from "../../utils/courseMirror";

/**
 * POST /api/admin/courses
 *
 * 需要管理员令牌（请求头 x-admin-token，或 body.token）。
 * 全部只操作 data/courses.json：
 *   { action: "save",   items: [...], categories: [...] }  整体替换
 *   { action: "upsert", item: {...} }                      新增或按 id 更新单条
 *   { action: "delete", id: "c001" }                       删除单条
 *   { action: "toggle", id: "c001" }                       上架 / 下架切换
 *   { action: "save_categories", categories: [...] }       整体保存频道（数组顺序即展示顺序）
 *   { action: "cat_toggle", id: "cat_english" }            开启 / 关闭频道
 *   { action: "delete_category", id: "cat_english" }       删除频道（有资源时拒绝）
 */
export default defineEventHandler(async (event) => {
  const body = (await readBody(event)) || {};
  const headers = getRequestHeaders(event) as Record<string, string>;
  const headerToken =
    headers["x-admin-token"] || (headers["authorization"] || "").replace(/^Bearer\s+/i, "");

  if (!tokenMatches(headerToken || body?.token)) {
    setResponseStatus(event, 401);
    return { code: 401, message: "令牌不正确" };
  }

  const file = await readCourses();
  const action = String(body.action || "").trim();

  if (action === "save") {
    if (!Array.isArray(body.items)) {
      setResponseStatus(event, 400);
      return { code: 400, message: "items 必须是数组" };
    }
    const items = body.items
      .map((x: unknown) => normalizeCourse(x))
      .filter((x: CourseRecord | null): x is CourseRecord => !!x);
    const categories = normalizeCategories(
      Array.isArray(body.categories) && body.categories.length
        ? body.categories
        : file.categories.length
          ? file.categories
          : defaultCategories()
    );

    // 分类被删掉时，把对应条目回落到第一个分类，避免前台出现空分类
    const allowed = new Set(categories.map((c) => c.name));
    for (const item of items) {
      if (!allowed.has(item.category)) item.category = categories[0].name;
    }

    await writeCourses({ ...file, categories, items });
  } else if (action === "upsert") {
    const item = normalizeCourse(body.item);
    if (!item) {
      setResponseStatus(event, 400);
      return { code: 400, message: "课程数据不合法（标题不能为空）" };
    }
    const idx = file.items.findIndex((x) => x.id === item.id);
    const items = [...file.items];
    if (idx >= 0) items[idx] = item;
    else items.unshift(item);
    await writeCourses({ ...file, items });
  } else if (action === "delete") {
    const id = String(body.id || "").trim();
    if (!id) {
      setResponseStatus(event, 400);
      return { code: 400, message: "缺少 id" };
    }
    const items = file.items.filter((x) => x.id !== id);
    if (items.length === file.items.length) {
      setResponseStatus(event, 404);
      return { code: 404, message: "没有找到该课程" };
    }
    await writeCourses({ ...file, items });
  } else if (action === "toggle") {
    const id = String(body.id || "").trim();
    const items = file.items.map((x) =>
      x.id === id ? { ...x, status: x.status === 1 ? 0 : 1 } : x
    );
    if (!items.some((x) => x.id === id)) {
      setResponseStatus(event, 404);
      return { code: 404, message: "没有找到该课程" };
    }
    await writeCourses({ ...file, items });
  } else if (action === "save_categories") {
    if (!Array.isArray(body.categories) || !body.categories.length) {
      setResponseStatus(event, 400);
      return { code: 400, message: "categories 必须是非空数组" };
    }
    const incoming = normalizeCategories(body.categories);

    // 改名时把该频道下的资源一起迁到新名字上，避免资源变孤儿
    const oldById = new Map(file.categories.map((c) => [c.id, c]));
    const renamed = new Map<string, string>();
    for (const c of incoming) {
      const old = oldById.get(c.id);
      if (old && old.name !== c.name) renamed.set(old.name, c.name);
    }
    const names = new Set(incoming.map((c) => c.name));
    const fallbackName = incoming[0].name;
    const items = file.items.map((it) => {
      let cat = it.category;
      if (renamed.has(cat)) cat = renamed.get(cat) as string;
      if (!names.has(cat)) cat = fallbackName;
      return cat === it.category ? it : { ...it, category: cat };
    });

    await writeCourses({ ...file, categories: incoming, items });
  } else if (action === "cat_toggle") {
    const id = String(body.id || "").trim();
    if (!id) {
      setResponseStatus(event, 400);
      return { code: 400, message: "缺少频道 id" };
    }
    let hit = false;
    const categories = file.categories.map((c) => {
      if (c.id !== id) return c;
      hit = true;
      return { ...c, enabled: !c.enabled };
    });
    if (!hit) {
      setResponseStatus(event, 404);
      return { code: 404, message: "没有找到该频道" };
    }
    await writeCourses({ ...file, categories });
  } else if (action === "delete_category") {
    const id = String(body.id || "").trim();
    const target = file.categories.find((c) => c.id === id);
    if (!target) {
      setResponseStatus(event, 404);
      return { code: 404, message: "没有找到该频道" };
    }
    if (file.categories.length <= 1) {
      setResponseStatus(event, 400);
      return { code: 400, message: "至少要保留一个频道" };
    }
    const used = file.items.filter((x) => x.category === target.name).length;
    if (used > 0) {
      setResponseStatus(event, 400);
      return {
        code: 400,
        message: `「${target.name}」下还有 ${used} 条资源，先把它们改到别的频道，或者用「关闭」隐藏这个频道`,
      };
    }
    await writeCourses({
      ...file,
      categories: file.categories.filter((c) => c.id !== id),
    });
  } else {
    setResponseStatus(event, 400);
    return {
      code: 400,
      message:
        "未知的 action，应为 save / upsert / delete / toggle / save_categories / cat_toggle / delete_category",
    };
  }

  // 回写后再读一次，保证返回给后台的是磁盘上的真实状态
  const latest = await readCourses();

  // 镜像到备用站（未配置 MIRROR_COURSES_URL 时是空操作，失败也不影响主站）
  await mirrorCourses({ items: latest.items, categories: latest.categories }, event);

  return {
    code: 0,
    message: "success",
    data: {
      version: latest.version,
      updatedAt: latest.updatedAt,
      categories: latest.categories,
      items: adminCourses(latest),
      total: latest.items.length,
    },
  };
});
