import { getString, setString, STORAGE_KEYS } from "./storage";
import { SEARCH_API_TOKEN } from "../config/secret.local";
import { alternateBase, markBaseFailed, setActiveBase } from "./apiEndpoint";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface ApiRequestOptions {
  apiBase: string;
  path: string;
  method?: HttpMethod;
  data?: any;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface ApiRequestResult<T> {
  data: T;
  statusCode: number;
  headers: Record<string, any>;
}

export interface ApiRequestHandle<T> {
  promise: Promise<ApiRequestResult<T>>;
  abort: () => void;
}

function trimSlash(s: string): string {
  return (s || "").trim().replace(/\/+$/, "");
}

function joinUrl(base: string, path: string): string {
  const b = trimSlash(base);
  const p = (path || "").trim().replace(/^\/+/, "");
  return `${b}/${p}`;
}

function extractCookieFromResponse(res: UniApp.RequestSuccessCallbackResult): string {
  const cookies: string[] = Array.isArray((res as any).cookies) ? (res as any).cookies : [];
  const header = (res as any).header || {};
  const setCookieHeader =
    header["Set-Cookie"] ||
    header["set-cookie"] ||
    header["SET-COOKIE"] ||
    "";

  const cookieLines: string[] = [];
  if (cookies.length > 0) cookieLines.push(...cookies);
  if (typeof setCookieHeader === "string" && setCookieHeader.trim()) cookieLines.push(setCookieHeader);

  const kvPairs: string[] = [];
  for (const line of cookieLines) {
    const first = String(line || "").split(";")[0]?.trim();
    if (first) kvPairs.push(first);
  }
  return kvPairs.join("; ");
}

/** 哪些失败值得换域名重试：网络层失败、网关/服务端错误；4xx 属于业务错误，不切换 */
function worthFailover(err: any): boolean {
  if (!err) return false;
  if (err.name === "AbortError") return false;
  if (err.name === "RequestFail") return true;
  const code = Number(err.statusCode || 0);
  return code >= 500;
}

export async function apiRequest<T>(opts: ApiRequestOptions): Promise<{
  data: T;
  statusCode: number;
  headers: Record<string, any>;
}> {
  try {
    return await apiRequestWithHandle<T>(opts).promise;
  } catch (err) {
    if (!worthFailover(err)) throw err;
    markBaseFailed(opts.apiBase);
    const alt = alternateBase(opts.apiBase);
    if (!alt) throw err;
    // 换备用域名重试一次；再失败就把错误交给调用方走兜底
    setActiveBase(alt);
    return await apiRequestWithHandle<T>({ ...opts, apiBase: alt }).promise;
  }
}

export function apiRequestWithHandle<T>(opts: ApiRequestOptions): ApiRequestHandle<T> {
  const url = joinUrl(opts.apiBase, opts.path);
  const method = (opts.method || "GET").toUpperCase() as HttpMethod;

  const cookie = getString(STORAGE_KEYS.authCookie, "");
  const headers: Record<string, any> = {
    "content-type": "application/json",
    // 搜索接口认证：服务端 nginx 校验 X-Panhub-Token，凭据只存在本地私有配置里
    "x-panhub-token": SEARCH_API_TOKEN,
    ...(opts.headers || {})
  };

  // H5 端手动设置 Cookie 通常无效；小程序端可以通过 header.cookie 携带
  // 同时 H5 若携带 withCredentials，会触发更严格的 CORS（必须精确 allow-origin + allow-credentials）
  // 本项目默认“未上锁即可搜索”，所以 H5 默认不带凭证以提升本地/跨域可用性。
  let withCredentials: boolean = true;
  // #ifdef H5
  withCredentials = false;
  // #endif
  if (cookie && withCredentials) headers.cookie = cookie;

  let aborted = false;
  let task: UniApp.RequestTask | null = null;
  let rejectRef: ((reason?: any) => void) | null = null;

  const promise = new Promise<ApiRequestResult<T>>((resolve, reject) => {
    rejectRef = reject;
    task = uni.request({
      url,
      method,
      data: opts.data,
      header: headers,
      timeout: opts.timeoutMs || 20000,
      withCredentials: withCredentials as any,
      success: (res) => {
        if (aborted) return;
        const newCookie = extractCookieFromResponse(res);
        if (newCookie) setString(STORAGE_KEYS.authCookie, newCookie);
        const payload = {
          data: res.data as any,
          statusCode: res.statusCode,
          headers: res.header || {}
        };

        // 注意：uni.request 在 HTTP 4xx/5xx 时也会进入 success 回调
        if (typeof res.statusCode === "number" && res.statusCode >= 400) {
          // 5xx 说明这一路服务不可用，标记该域名 10 分钟不优先（4xx 是业务错误，不动）
          if (res.statusCode >= 500) markBaseFailed(opts.apiBase);
          const body: any = res.data || {};
          const msg =
            body?.statusMessage ||
            body?.message ||
            body?.error ||
            `HTTP ${res.statusCode}`;
          const err: any = new Error(String(msg));
          err.statusCode = res.statusCode;
          err.data = body;
          err.headers = res.header || {};
          reject(err);
          return;
        }

        resolve(payload);
      },
      fail: (err) => {
        if (aborted) return;
        markBaseFailed(opts.apiBase);
        const msg =
          (err as any)?.errMsg ||
          (err as any)?.message ||
          (() => {
            try {
              return JSON.stringify(err);
            } catch {
              return "request failed";
            }
          })();

        const e: any = new Error(String(msg));
        e.name = "RequestFail";
        e.err = err;
        reject(e);
      }
    });
  });

  return {
    promise,
    abort: () => {
      if (aborted) return;
      aborted = true;
      try {
        const err: any = new Error("AbortError");
        err.name = "AbortError";
        rejectRef?.(err);
      } catch {}
      try {
        task?.abort();
      } catch {}
    }
  };
}
