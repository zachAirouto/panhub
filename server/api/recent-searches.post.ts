import { getQuery, readBody, setHeader } from "h3";
import { recordRecentTerm } from "../utils/recentTerms";

/**
 * POST /api/recent-searches  { term }   （也兼容 ?term= 与纯文本 body）
 *
 * 记录一次搜索词。失败静默（小程序端也不重试），不要因为写盘问题挡住搜索。
 */
export default defineEventHandler(async (event) => {
  setHeader(event, "cache-control", "no-store");

  let body: any = null;
  try {
    body = await readBody(event);
  } catch {
    body = null;
  }

  // body 可能被上游按 text 处理成字符串，这里三种形态都兜住
  let term = "";
  if (typeof body === "string") {
    try {
      const parsed = JSON.parse(body);
      term = parsed?.term ?? parsed?.keyword ?? "";
    } catch {
      term = body;
    }
  } else if (body && typeof body === "object") {
    term = body.term ?? body.keyword ?? "";
  }
  if (!term) term = String(getQuery(event).term || "");

  const ok = await recordRecentTerm(term);

  return {
    code: 0,
    message: ok ? "success" : "ignored",
    data: { recorded: ok },
  };
});
