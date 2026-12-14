import { adminToken } from "./adminResources";

/**
 * 课程数据镜像：主站保存后推给备用站
 *
 * 目的：mctd.online 与 kongfanwen.com 两个域名都给小程序提供同一份内容，
 * 管理端改一次，两边一起更新。任一域名/服务器失效时，另一边的数据仍是完整的。
 *
 * 配置（只在主站设置）：
 *   MIRROR_COURSES_URL   备用站的后台接口，例如 https://kongfanwen.com/panhub/api/admin/courses
 *   PANHUB_GUARD_TOKEN   备用站 nginx 的 x-panhub-token 校验值
 *
 * 注意：备用站自身不要再配 MIRROR_COURSES_URL，否则两台互相推送会形成回环。
 */
export interface MirrorPayload {
  items: unknown[];
  categories: unknown[];
}

function mirrorUrl(): string {
  const url = String(process.env.MIRROR_COURSES_URL || "").trim();
  if (!url || url.toLowerCase() === "off") return "";
  return url;
}

/** 是否启用了镜像（后台可用来提示当前状态） */
export function mirrorEnabled(): boolean {
  return !!mirrorUrl();
}

/** 目标地址就是自己时跳过，防止自循环 */
function isSelfTarget(url: string, event?: any): boolean {
  try {
    const host = String(
      event?.node?.req?.headers?.host || event?.headers?.host || ""
    )
      .toLowerCase()
      .split(":")[0];
    if (!host) return false;
    return url.toLowerCase().includes(host);
  } catch {
    return false;
  }
}

/**
 * 推送最新全量数据到备用站。
 * 失败一律静默：备用站不可达不能影响主站保存。
 */
export async function mirrorCourses(
  payload: MirrorPayload,
  event?: any
): Promise<boolean> {
  const url = mirrorUrl();
  if (!url) return false;
  if (!Array.isArray(payload?.items)) return false;
  if (isSelfTarget(url, event)) return false;

  const headers: Record<string, string> = {
    "content-type": "application/json",
    // 备用站后台接口的管理员令牌（与主站同源）
    "x-admin-token": adminToken(),
  };
  const guard = String(process.env.PANHUB_GUARD_TOKEN || "").trim();
  if (guard) headers["x-panhub-token"] = guard;

  const body = JSON.stringify({
    action: "save",
    items: payload.items,
    categories: payload.categories,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** 备用站的上传接口地址：把 .../admin/courses 换成 .../admin/upload */
function mirrorUploadUrl(): string {
  const url = mirrorUrl();
  if (!url) return "";
  if (/\/courses\/?$/.test(url)) return url.replace(/\/courses\/?$/, "/upload");
  return url.replace(/\/?$/, "/upload");
}

/**
 * 把刚上传的图片同步一份到备用站。
 *
 * 封面地址在数据里存的是相对路径 /uploads/xxx.jpg，小程序按「当前接口域名」拼，
 * 所以两边磁盘上都得有这张图，否则切到备用域名时封面会 404。
 * 失败静默：主站能用比镜像成功更重要。
 */
export async function mirrorUpload(
  buf: Buffer,
  name: string,
  mime: string,
  event?: any
): Promise<boolean> {
  const url = mirrorUploadUrl();
  if (!url) return false;
  if (isSelfTarget(url, event)) return false;

  const headers: Record<string, string> = {
    "x-admin-token": adminToken(),
    // 让备用站知道这是镜像过来的，不要再往回推
    "x-mirrored": "1",
  };
  const guard = String(process.env.PANHUB_GUARD_TOKEN || "").trim();
  if (guard) headers["x-panhub-token"] = guard;

  const form = new FormData();
  form.append("file", new Blob([buf], { type: mime }), name);
  form.append("mirrored", "1");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: form,
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
