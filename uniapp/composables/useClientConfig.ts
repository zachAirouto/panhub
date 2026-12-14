import { ref, type Ref } from "vue";
import { fetchClientConfig } from "../api/clientConfig";
import { OPS_DEFAULT } from "../config/ops";
import type { ClientConfig } from "../types/clientConfig";
import { isDevMode } from "../utils/env";
import { getActiveBase, probeBases } from "../utils/apiEndpoint";
import { getJson, getString, setJson, STORAGE_KEYS } from "../utils/storage";

let singleton: Ref<ClientConfig> | null = null;

function normalizeBool(v: any): boolean {
  return v === true;
}

function normalizeString(v: any, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

/**
 * 广告位 ID 专用：服务端没配（空串）时回退到本地 OPS_DEFAULT，
 * 否则线上环境变量没设就会把 ops.ts 里填好的 adunit 覆盖成空串，
 * 导致广告位「看起来配了」实际不播。优先级：服务端非空 > 本地兜底。
 */
function pickUnitId(v: any, fallback: string): string {
  const s = typeof v === "string" ? v.trim() : "";
  return s || fallback;
}

function isLocalHostLike(hostOrUrl: string): boolean {
  const s = String(hostOrUrl || "").toLowerCase();
  return (
    s.includes("localhost") ||
    s.includes("127.0.0.1") ||
    s.includes("[::1]") ||
    s.includes("::1")
  );
}

function normalizeConfig(input: any): ClientConfig {
  return {
    announcement: normalizeString(input?.announcement, ""),
    opsMode: normalizeString(input?.opsMode, "prod"),
    featureFlags: {
      allowUserPickSources: normalizeBool(input?.featureFlags?.allowUserPickSources),
      allowUserSetApiBase: normalizeBool(input?.featureFlags?.allowUserSetApiBase),
      enableTg: normalizeBool(input?.featureFlags?.enableTg),
    },
    ads: {
      weixinBannerUnitId: pickUnitId(input?.ads?.weixinBannerUnitId, OPS_DEFAULT.ads.weixinBannerUnitId),
      weixinRewardUnitId: pickUnitId(input?.ads?.weixinRewardUnitId, OPS_DEFAULT.ads.weixinRewardUnitId),
      weixinInterstitialUnitId: pickUnitId(
        input?.ads?.weixinInterstitialUnitId,
        OPS_DEFAULT.ads.weixinInterstitialUnitId,
      ),
      weixinNativeUnitId: pickUnitId(input?.ads?.weixinNativeUnitId, OPS_DEFAULT.ads.weixinNativeUnitId),
      uniadBannerAdpid: pickUnitId(input?.ads?.uniadBannerAdpid, OPS_DEFAULT.ads.uniadBannerAdpid),
    },
  };
}

function defaultConfig(): ClientConfig {
  return {
    announcement: "",
    opsMode: "prod",
    featureFlags: {
      allowUserPickSources: OPS_DEFAULT.allowUserPickSources,
      allowUserSetApiBase: OPS_DEFAULT.allowUserSetApiBase,
      enableTg: OPS_DEFAULT.enableTg,
    },
    ads: {
      weixinBannerUnitId: OPS_DEFAULT.ads.weixinBannerUnitId,
      weixinRewardUnitId: OPS_DEFAULT.ads.weixinRewardUnitId,
      weixinInterstitialUnitId: OPS_DEFAULT.ads.weixinInterstitialUnitId,
      weixinNativeUnitId: OPS_DEFAULT.ads.weixinNativeUnitId,
      uniadBannerAdpid: OPS_DEFAULT.ads.uniadBannerAdpid,
    },
  };
}

export function useClientConfig() {
  if (!singleton) singleton = ref<ClientConfig>(defaultConfig());
  const clientConfig = singleton;

  function loadFromStorage(): void {
    const cached = getJson<any>(STORAGE_KEYS.clientConfig, null as any);
    if (cached) clientConfig.value = normalizeConfig(cached);
  }

  function saveToStorage(): void {
    setJson(STORAGE_KEYS.clientConfig, clientConfig.value);
  }

  /**
   * 获取当前“有效”的 API Base
   * - 运营版通常不允许用户自定义；直接使用内置 defaultApiBase
   * - 开启 allowUserSetApiBase 时，优先使用 storage 里的 apiBase
   */
  function getEffectiveApiBase(): string {
    const allow = !!clientConfig.value.featureFlags.allowUserSetApiBase;
    const dev = isDevMode();
    const stored = getString(STORAGE_KEYS.apiBase, "").trim();
    // 开发调试：允许临时覆盖，避免“运营默认锁死”导致本地联调不便
    // 但线上域名访问时，若历史缓存仍是 localhost/127.0.0.1，则忽略该缓存，避免请求打回本地
    if ((allow || dev) && stored) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const w = (globalThis as any)?.window;
        const originStr = String(w?.location?.origin || "");
        const originIsLocal = isLocalHostLike(originStr);
        const storedIsLocal = isLocalHostLike(stored);
        if (!(storedIsLocal && !originIsLocal)) {
          return stored.replace(/\/+$/, "");
        }
      } catch {
        return stored.replace(/\/+$/, "");
      }
    }
    // H5：如果是线上同域部署，优先用当前站点路径推导 API，避免默认地址配错
    // 本地开发（localhost/127.0.0.1）不要用 location.origin，否则会指到 uniapp dev server 端口而不是后端端口
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const w = (globalThis as any)?.window;
      const originStr = w?.location?.origin;
      const pathname = String(w?.location?.pathname || "");
      if (typeof originStr === "string" && originStr.startsWith("http")) {
        const u = new URL(originStr);
        const host = (u.hostname || "").toLowerCase();
        const isLocal = isLocalHostLike(host);
        if (!isLocal) {
          const origin = originStr.replace(/\/+$/, "");
          if (pathname.startsWith("/panhub/") || pathname === "/panhub") {
            return `${origin}/panhub/api`;
          }
          return `${origin}/api`;
        }
      }
    } catch {
      // ignore
    }
    // 小程序端拿不到 window，走主备域名自动切换（utils/apiEndpoint.ts）
    const hasWindow = typeof (globalThis as any)?.window !== "undefined";
    if (!hasWindow) return getActiveBase();
    return OPS_DEFAULT.defaultApiBase.replace(/\/+$/, "");
  }

  async function refreshFromServer(): Promise<void> {
    const base = getEffectiveApiBase();
    const cfg = await fetchClientConfig(base);
    clientConfig.value = normalizeConfig(cfg);
    saveToStorage();
  }

  // 初始化：首次调用时加载
  if (!clientConfig.value) {
    clientConfig.value = defaultConfig();
  }

  return {
    clientConfig,
    loadFromStorage,
    refreshFromServer,
    getEffectiveApiBase,
  };
}
