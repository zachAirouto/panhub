import { defineEventHandler, getQuery, setResponseStatus } from "h3";

/**
 * 生成资源小程序码（getwxacodeunlimit）。
 *
 * 需要的环境变量：WX_APPID / WX_SECRET（小程序后台 → 开发管理 → 开发设置）。
 * 还需要把服务器出口 IP 加进「IP 白名单」，否则微信会返回 40164。
 *
 * 没配密钥时返回 503，前端据此降级为「不带码的海报」，不影响正常使用。
 */
let tokenCache: { token: string; exp: number } | null = null;

async function getAccessToken(appid: string, secret: string): Promise<string> {
  if (tokenCache && tokenCache.exp > Date.now()) return tokenCache.token;
  const url =
    "https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential" +
    `&appid=${encodeURIComponent(appid)}&secret=${encodeURIComponent(secret)}`;
  const res = await $fetch<any>(url, { timeout: 8000 });
  const token = String(res?.access_token || "");
  if (!token) throw new Error(String(res?.errmsg || "获取 access_token 失败"));
  // 微信给 7200 秒，提前 5 分钟过期，避免边界失败
  tokenCache = {
    token,
    exp: Date.now() + Math.max(60, Number(res?.expires_in || 7200) - 300) * 1000,
  };
  return token;
}

/** 微信这个接口实际返回 JPEG，早期版本写死 image/png 会让部分客户端渲染异常 */
function sniffImageType(buf: Buffer): string {
  if (buf.length > 3 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e) return "image/png";
  if (buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.length > 3 && buf.subarray(0, 3).toString() === "GIF") return "image/gif";
  return "image/png";
}

export default defineEventHandler(async (event) => {
  const appid = String(process.env.WX_APPID || "").trim();
  const secret = String(process.env.WX_SECRET || "").trim();
  const query = getQuery(event);
  const id = String(query.id || "").trim();
  // 海报是长图，码太小扫不动；默认 430，允许 280~1000
  const width = Math.min(1000, Math.max(280, Number(query.w || 430) || 430));

  if (!appid || !secret) {
    setResponseStatus(event, 503);
    return { ok: false, msg: "未配置 WX_APPID / WX_SECRET" };
  }
  if (!id) {
    setResponseStatus(event, 400);
    return { ok: false, msg: "缺少 id" };
  }

  try {
    const token = await getAccessToken(appid, secret);
    const raw = await $fetch<ArrayBuffer>(
      `https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${token}`,
      {
        method: "POST",
        body: {
          // scene 最长 32 字符，这里直接放资源 id；详情页 onLoad 会解码
          scene: id.slice(0, 32),
          page: "pages/course/detail",
          // 未发布版本也能生成，避免上线前海报空白
          check_path: false,
          env_version: "release",
          width,
        },
        responseType: "arrayBuffer",
        timeout: 10000,
      }
    );

    const buf = Buffer.from(raw as unknown as ArrayBuffer);
    // 微信出错时返回的是 JSON（很小），正常返回是图片
    const looksJson = buf.length > 0 && buf.length < 512 && buf.subarray(0, 1).toString() === "{";
    if (looksJson) {
      const err = JSON.parse(buf.toString("utf-8"));
      setResponseStatus(event, 502);
      return { ok: false, msg: String(err?.errmsg || "小程序码生成失败") };
    }

    // 不能直接 return Buffer（h3 会 JSON 序列化成 {"type":"Buffer",...}），
    // 也不要 sendStream（这个版本会先结束响应变 204）。用标准 Response 交回二进制。
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": sniffImageType(buf),
        // 资源 id 内容不变，小程序码可长缓存
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err: any) {
    setResponseStatus(event, 502);
    return { ok: false, msg: String(err?.message || err || "生成失败") };
  }
});
