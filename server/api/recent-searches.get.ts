import { getQuery, setHeader } from "h3";
import { readRecentTerms } from "../utils/recentTerms";

/**
 * GET /api/recent-searches?limit=50
 *
 * 小程序首页「最近搜索」的数据源。公开接口，不缓存，避免上报后看不到自己的词。
 */
export default defineEventHandler(async (event) => {
  const q = getQuery(event);
  const terms = await readRecentTerms(Number(q.limit) || 50);

  setHeader(event, "cache-control", "no-store");

  return {
    code: 0,
    message: "success",
    data: { terms },
  };
});
