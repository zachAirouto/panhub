import { getRequestHeaders, readMultipartFormData } from "h3";
import { tokenMatches } from "../../utils/adminResources";
import { mirrorUpload } from "../../utils/courseMirror";
import { MAX_UPLOAD_BYTES, saveUpload } from "../../utils/uploads";

/**
 * POST /api/admin/upload
 *
 * 后台封面图上传。multipart/form-data，字段名 file（也接受 image / cover）。
 * 鉴权与其它后台接口一致：请求头 x-admin-token（或 body.token）。
 *
 * 返回：
 *   { code: 0, data: { path: "/uploads/xxx.jpg", name, size, ext, absUrl } }
 *   path 是相对路径，直接存进 coverUrl；absUrl 是服务端能推断出的绝对地址（推断不出则为空，
 *   由后台页面用 location.origin 补全）。
 */
export default defineEventHandler(async (event) => {
  const headers = getRequestHeaders(event) as Record<string, string>;
  const headerToken =
    headers["x-admin-token"] || (headers["authorization"] || "").replace(/^Bearer\s+/i, "");

  const parts = await readMultipartFormData(event).catch(() => null);
  const bodyToken =
    (parts || []).find((p) => p.name === "token")?.data?.toString("utf8") || "";

  if (!tokenMatches(headerToken || bodyToken)) {
    setResponseStatus(event, 401);
    return { code: 401, message: "令牌不正确" };
  }

  if (!parts || !parts.length) {
    setResponseStatus(event, 400);
    return { code: 400, message: "请用 multipart/form-data 上传文件" };
  }

  const filePart =
    parts.find((p) => p.filename && (p.name === "file" || p.name === "image" || p.name === "cover")) ||
    parts.find((p) => p.filename);

  const buf = filePart?.data;
  if (!buf || !buf.length) {
    setResponseStatus(event, 400);
    return { code: 400, message: "没有收到文件内容" };
  }

  if (buf.length > MAX_UPLOAD_BYTES) {
    setResponseStatus(event, 413);
    return { code: 413, message: `图片太大了，单张最多 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB` };
  }

  const saved = await saveUpload(buf);
  if (!saved) {
    setResponseStatus(event, 415);
    return { code: 415, message: "只支持 jpg / png / webp / gif 图片" };
  }

  // 推断绝对地址：优先用请求头里的 Host（本地或直连 nginx 时有），
  // 容器里取不到时留空，由后台页面用 location.origin 补。
  const host = (
    headers["x-forwarded-host"] ||
    headers["host"] ||
    String(process.env.PANHUB_PUBLIC_HOST || "")
  )
    .split(",")[0]
    .trim();
  const proto = (headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const absUrl = host ? `${proto}://${host}${saved.path}` : "";

  // 同步一份到备用站（未配置镜像或失败都静默）
  const mirrored =
    headers["x-mirrored"] === "1"
      ? false
      : await mirrorUpload(buf, saved.name, `image/${saved.ext}`, event);

  return {
    code: 0,
    message: "success",
    data: {
      path: saved.path,
      name: saved.name,
      size: saved.size,
      ext: saved.ext,
      absUrl,
      mirrored,
    },
  };
});
