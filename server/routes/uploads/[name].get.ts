import { getRouterParam, setHeader, setResponseStatus } from "h3";
import { mimeOfUpload, readUpload } from "../../utils/uploads";

/**
 * GET /uploads/:name
 *
 * 后台传上来的封面图。文件名是内容哈希，内容永不变化，可以放心长缓存。
 * 找不到直接 404，交给前端的渐变兜底。
 */
export default defineEventHandler(async (event) => {
  const name = String(getRouterParam(event, "name") || "");
  const buf = await readUpload(name);

  if (!buf) {
    setResponseStatus(event, 404);
    setHeader(event, "Cache-Control", "no-store");
    return "not found";
  }

  // 内容哈希命名 → 一年强缓存 + immutable；允许跨域，小程序 image 可直接引用
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": mimeOfUpload(name),
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
    },
  });
});
