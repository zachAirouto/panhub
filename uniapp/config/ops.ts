export const OPS_DEFAULT = {
  appName: "盘搜",
  // 运营版建议把这里改成你自己的线上域名，例如：https://your-domain.com/api
  // 注意：小程序 request 域名必须是 HTTPS 且配置进白名单
  // H5 端会在运行时优先尝试使用 location.origin + "/api"（见 useClientConfig.ts）
  // 本地联调：用 127.0.0.1 可避免部分环境 localhost->IPv6(::1) 导致连接失败
  defaultApiBase: "https://mctd.online/api",
  // 已上线：关闭用户自改接口地址，避免老版本残留的 storage 把请求打回旧域名
  allowUserSetApiBase: false,
  // 运营版建议关闭，把“来源/插件/频道”等复杂能力收口成一键搜索
  allowUserPickSources: false,
  // 合规考虑：运营版默认关闭 TG 来源
  enableTg: false,
  /**
   * 视频解析服务接口基址（对应服务器上 kongfanwen.com/parse/ 反代）。
   * 拼接后为 <base>/parse?url=... 与 <base>/config。
   * 部署地址变化时只改这一行即可，不用动页面。
   */
  defaultParseApiBase: "https://kongfanwen.com/parse/api",
  ads: {
    // 微信流量主 banner unit-id（在微信小程序后台申请）
    weixinBannerUnitId: "",
    // 微信流量主激励视频 unit-id（搜索复制和精品广告领取共用）
    // 留空则使用 utils/rewardAd.ts 里的兜底 ID；
    // 服务端可通过 WEIXIN_REWARD_UNIT_ID 环境变量下发，优先级最高
    weixinRewardUnitId: "",
    // 预留的插屏广告位，复制流程只使用激励视频
    // 留空则用 utils/interstitialAd.ts 的兜底；服务端 WEIXIN_INTERSTITIAL_UNIT_ID 优先
    weixinInterstitialUnitId: "",
    // 原生模板广告 unit-id（流量主后台 → 广告位管理 → 新建「原生模板广告」）
    // 有值才渲染，留空则列表里不出现任何广告块
    weixinNativeUnitId: "",
    // uni-ad banner adpid（在 DCloud uni-ad 后台申请）
    uniadBannerAdpid: "",
  },
  /** 用户点「复制推广语」时的文案，可自行改小程序名称、口令或落地说明 */
  promoCopyText:
    "【盘搜】整理互联网上已公开的分享链接信息，便于学习、办公检索。\n" +
    "微信里搜小程序「盘搜」或由好友转发小程序卡片打开。\n" +
    "请遵守法律法规，勿检索、传播未获授权的内容，后果自负。",
  /**
   * 运营推荐词池：按「自然日」轮换插入「试试这样搜」与推荐词前列。
   * 有活动时把活动词放进数组即可（无需改代码逻辑）。
   */
  opsFeaturedTerms: ["教资笔试", "公考申论", "Excel教程", "PPT模板"],
} as const;

