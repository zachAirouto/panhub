import { defineEventHandler, getRequestHost } from "h3";

export default defineEventHandler((event) => {
  const config = useRuntimeConfig();
  const pub: any = config.public || {};

  // 同一套代码同时服务两个站点：
  // - mctd.online：接口前缀 /api
  // - kongfanwen.com：老 H5 站挂在 /panhub/ 下，前缀是 /panhub/api
  let host = "";
  // 兼容不同 h3 版本的取头方式，任一命中即可
  const ev: any = event as any;
  try {
    const hdrs = ev?.req?.headers;
    if (hdrs && typeof hdrs.get === "function") {
      host = String(
        hdrs.get("x-forwarded-host") || hdrs.get("host") || ""
      ).toLowerCase();
    }
  } catch {
    host = "";
  }
  if (!host) {
    try {
      host = String(ev?.node?.req?.headers?.host || "").toLowerCase();
    } catch {
      host = "";
    }
  }
  if (!host) {
    try {
      host = String(getRequestHost(event) || "").toLowerCase();
    } catch {
      host = "";
    }
  }
  // 老站形态优先看部署标识（容器的 LEGACY_SITE=1），取不到 Host 时也能判断
  const legacy =
    String(process.env.LEGACY_SITE || "") === "1" || host.includes("kongfanwen.com");
  const apiBase = legacy ? "/panhub/api" : "/api";

  return {
    code: 0,
    message: "success",
    data: {
      // 老 H5 前端（panhub-wanpan）读的字段，保持与原来一致
      apiBase,
      siteUrl: legacy ? "https://kongfanwen.com/panhub" : String(pub.siteUrl || ""),
      searchEndpoint: `${apiBase}/search`,
      hotSearchesEndpoint: `${apiBase}/hot-searches`,
      statusEndpoint: `${apiBase}/status`,
      healthEndpoint: `${apiBase}/health`,
      defaultSettings: { concurrency: 4, pluginTimeoutMs: 5000 },
      locked: false,

      announcement: String(pub.announcement || ""),
      opsMode: String(pub.opsMode || "prod"),
      // 运营期间建议默认隐藏/收口“来源选择”，避免配置复杂度与合规风险
      featureFlags: {
        allowUserPickSources: !!pub.allowUserPickSources,
        allowUserSetApiBase: !!pub.allowUserSetApiBase,
        enableTg: !!pub.enableTg,
      },
      ads: {
        // 微信流量主 banner unit-id（在微信小程序后台申请）
        weixinBannerUnitId: String(pub.weixinBannerUnitId || ""),
        // 微信流量主激励视频 unit-id（详情页解锁前播放）
        weixinRewardUnitId: String(pub.weixinRewardUnitId || ""),
        // 微信流量主插屏 unit-id（搜索结果复制后按频控展示）
        weixinInterstitialUnitId: String(pub.weixinInterstitialUnitId || ""),
        // 微信流量主原生模板 unit-id（精品列表内嵌广告块）
        weixinNativeUnitId: String(pub.weixinNativeUnitId || ""),
        // uni-ad banner adpid（在 DCloud uni-ad 后台申请）
        uniadBannerAdpid: String(pub.uniadBannerAdpid || ""),
      },
    },
  };
});
