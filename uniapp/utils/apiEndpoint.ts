/**
 * 接口主备地址与自动切换
 *
 * 目的：主域名（mctd.online）失效时，小程序能自动切到备用域名，
 * 避免用户遇到「搜不出来 / 精品页空着」这种整体不可用。
 *
 * 规则：
 * - 候选按顺序尝试，第一个探测成功的成为当前地址，写进 storage，下次启动直接复用
 * - 某个地址网络失败或 5xx，标记 10 分钟不再优先使用，当前地址让给其它候选
 * - 4xx 不切换（那是业务错误，不是域名坏了）
 */
import { getJson, getString, setJson, setString } from "./storage";
import { SEARCH_API_TOKEN } from "../config/secret.local";
import { OPS_DEFAULT } from "../config/ops";

/** 接口候选地址：主用在前，备用在后面 */
export const API_BASES: string[] = [
  OPS_DEFAULT.defaultApiBase.replace(/\/+$/, ""),
  "https://kongfanwen.com/panhub/api",
];

const KEY_ACTIVE = "panhub_uni.activeApiBase";
const KEY_DOWN = "panhub_uni.apiBaseDownMap";
/** 失败后多久再试这个地址 */
const DOWN_TTL_MS = 10 * 60 * 1000;
/** 探测用的轻量接口 */
const PROBE_PATH = "courses";
const PROBE_TIMEOUT_MS = 4000;

type DownMap = Record<string, number>;

function trimSlash(s: string): string {
  return String(s || "").trim().replace(/\/+$/, "");
}

function readDown(): DownMap {
  const raw = getJson<DownMap>(KEY_DOWN, {} as DownMap);
  const out: DownMap = {};
  if (!raw || typeof raw !== "object") return out;
  const now = Date.now();
  Object.keys(raw).forEach((k) => {
    const t = Number((raw as any)[k]);
    if (Number.isFinite(t) && t > now) out[trimSlash(k)] = t;
  });
  return out;
}

function isDown(base: string, down: DownMap): boolean {
  const t = down[trimSlash(base)];
  return !!t && t > Date.now();
}

/** 当前应当使用的接口地址（同步，供各处直接取用） */
export function getActiveBase(): string {
  const down = readDown();
  const cached = trimSlash(getString(KEY_ACTIVE, ""));
  if (cached && API_BASES.indexOf(cached) >= 0 && !isDown(cached, down)) {
    return cached;
  }
  for (let i = 0; i < API_BASES.length; i++) {
    if (!isDown(API_BASES[i], down)) return API_BASES[i];
  }
  // 全部被标记失败（可能是本地时钟异常），回到主地址兜底
  return API_BASES[0];
}

/** 记录当前使用的地址 */
export function setActiveBase(base: string): void {
  const b = trimSlash(base);
  if (API_BASES.indexOf(b) >= 0) setString(KEY_ACTIVE, b);
}

/** 这个地址失败了：冷却期内不再优先使用，并让出当前地址 */
export function markBaseFailed(base: string): void {
  const b = trimSlash(base);
  if (API_BASES.indexOf(b) < 0) return;
  const down = readDown();
  down[b] = Date.now() + DOWN_TTL_MS;
  setJson(KEY_DOWN, down);
  if (trimSlash(getString(KEY_ACTIVE, "")) === b) setString(KEY_ACTIVE, "");
}

/** 取一个不同于 base 的可用地址，没有则返回空串 */
export function alternateBase(base: string): string {
  const cur = trimSlash(base);
  const down = readDown();
  for (let i = 0; i < API_BASES.length; i++) {
    const b = API_BASES[i];
    if (b !== cur && !isDown(b, down)) return b;
  }
  return "";
}

/**
 * 启动时探测：按顺序请求第一个能通的候选地址并写为当前地址。
 * 全部失败时保持原状，由各页面按兜底逻辑处理。
 */
export function probeBases(): Promise<string> {
  return new Promise((resolve) => {
    const down = readDown();
    let index = 0;

    const next = () => {
      if (index >= API_BASES.length) {
        resolve(getActiveBase());
        return;
      }
      const base = API_BASES[index++];
      if (isDown(base, down)) {
        next();
        return;
      }
      try {
        uni.request({
          url: `${base}/${PROBE_PATH}`,
          method: "GET",
          timeout: PROBE_TIMEOUT_MS,
          header: {
            "content-type": "application/json",
            "x-panhub-token": SEARCH_API_TOKEN,
          },
          success: (res) => {
            if (res.statusCode >= 200 && res.statusCode < 400) {
              setActiveBase(base);
              resolve(base);
              return;
            }
            markBaseFailed(base);
            next();
          },
          fail: () => {
            markBaseFailed(base);
            next();
          },
        });
      } catch {
        next();
      }
    };

    next();
  });
}

/** 手动清空切换状态（调试用：恢复主地址优先） */
export function resetApiEndpoints(): void {
  setString(KEY_ACTIVE, "");
  setJson(KEY_DOWN, {});
}
