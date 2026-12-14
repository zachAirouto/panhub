/**
 * 图片/静态资源地址解析
 *
 * 后台把封面存成相对路径（/uploads/xxx.jpg），好处是换域名、换服务器都不用改数据。
 * 小程序里 <image> 必须给绝对地址，所以在这里按「当前接口地址」拼出站点前缀：
 *   https://mctd.online/api            → https://mctd.online/uploads/xxx.jpg
 *   https://kongfanwen.com/panhub/api  → https://kongfanwen.com/panhub/uploads/xxx.jpg
 *
 * 也就是说封面会跟着主备域名一起切换，跟接口地址保持同一台机器。
 */
import { getActiveBase } from "./apiEndpoint";

/** 站点前缀：接口地址去掉结尾的 /api */
export function assetBase(): string {
  const base = String(getActiveBase() || "").trim().replace(/\/+$/, "");
  return base.replace(/\/api$/i, "");
}

/** 把 coverUrl 之类解析成 <image> 能用的绝对地址；外链原样返回 */
export function resolveAssetUrl(url: string): string {
  const u = String(url || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (u.startsWith("//")) return `https:${u}`;
  if (u.startsWith("/")) return assetBase() + u;
  return u;
}
