import { defineEventHandler, getQuery, setHeader } from "h3";
import { searchOwnResources } from "../utils/ownSearch";

/**
 * 自有资源优先搜索：首页实时搜索调用，命中用户自己的网盘链接时置顶展示。
 * 只读本地清单，不触碰第三方搜索，延迟可忽略。
 */
export default defineEventHandler(async (event) => {
  setHeader(event, "cache-control", "no-store");
  const kw = String(getQuery(event).kw || "").trim().slice(0, 40);
  if (!kw) return { code: 0, data: { kw, items: [] } };
  try {
    const items = await searchOwnResources(kw, 8);
    return { code: 0, data: { kw, items } };
  } catch {
    return { code: 0, data: { kw, items: [] } };
  }
});
