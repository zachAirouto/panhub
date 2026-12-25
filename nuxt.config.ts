// https://nuxt.com/docs/api/configuration/nuxt-config
import channelsConfig from "./config/channels.json";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: false },
  // 本地联调：允许 uniapp H5(dev server 端口) 跨域访问 /api/*
  // 线上同域部署不需要这段
  devServer: {
    cors: {
      origin: [/^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/],
      credentials: false,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: "zh-CN" },
      title: "5i分享 · 全网网盘搜索",
      titleTemplate: "%s · 5i分享",
      meta: [
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
        },
        {
          name: "description",
          content:
            "5i分享：聚合夸克、百度、阿里云盘等多个网盘来源的资源搜索工具，支持实时检索分享链接。",
        },
        {
          name: "keywords",
          content:
            "网盘搜索, 夸克网盘, 百度网盘, 阿里云盘, 115, 迅雷, 资源搜索, 盘搜, 5i分享",
        },
        { name: "theme-color", content: "#14141a" },
        // 允许搜索引擎展示大图预览与完整摘要，提升点击率
        {
          name: "robots",
          content:
            "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
        },
        { name: "format-detection", content: "telephone=no" },
        // 百度移动适配声明：响应式站点
        { name: "applicable-device", content: "pc,mobile" },
        { name: "author", content: "5i分享" },
        // 百度收录要求：页面发布时间信号（构建时生成，用于搜索排序与展现）
        { name: "dateUpdate", content: new Date().toISOString().slice(0, 10) },
        // 百度搜索资源平台站点归属验证（HTML 标签方式，不可删除，否则验证失效）
        { name: "baidu-site-verification", content: "codeva-9zUpJ0vBWj" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "5i分享" },
        { property: "og:locale", content: "zh_CN" },
        { property: "og:image", content: "/og.png" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: "5i分享 · 全网网盘资源搜索" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: "/og.png" },
      ],
      link: [
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        {
          rel: "icon",
          type: "image/png",
          sizes: "32x32",
          href: "/favicon-32x32.png",
        },
        {
          rel: "icon",
          type: "image/png",
          sizes: "16x16",
          href: "/favicon-16x16.png",
        },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "manifest", href: "/site.webmanifest" },
      ],
    },
  },
  nitro: {
    // 根据环境变量动态选择部署 preset
    preset: process.env.VERCEL
      ? "vercel"
      : process.env.NITRO_PRESET || "cloudflare-module",
    // cheerio 及其依赖必须 inline 打进产物：
    // 线上 Docker 只 COPY .output，而 Nitro 的 .nitro 目录是 tree-shaken 的精简包，
    // 外部化后缺 entities/dist/esm/index.js 之类文件，容器里一 require 就 ERR_MODULE_NOT_FOUND。
    externals: {
      inline: [
        "cheerio",
        "cheerio-select",
        "css-select",
        "css-what",
        "dom-serializer",
        "domelementtype",
        "domhandler",
        "domutils",
        "entities",
        "htmlparser2",
        "nth-check",
        "boolbase",
        "parse5",
        "parse5-htmlparser2-tree-adapter",
        "encoding-sniffer",
        "whatwg-encoding",
        "whatwg-mimetype",
        "undici",
      ],
    },
    // Vercel serverless function 最大执行时间（Pro: 60s, Hobby: 10s）
    vercel: {
      functions: {
        maxDuration: 60,
      },
    },
  },
  routeRules: {
    "/": { swr: false, cache: false, headers: { "Cache-Control": "no-store" } },
    "/channels": { swr: false, cache: false, headers: { "Cache-Control": "no-store" } },
    "/channels/**": { swr: false, cache: false, headers: { "Cache-Control": "no-store" } },
    "/api/web-channels": { swr: false, cache: false },
    // 本地开发：允许跨域访问 API（uniapp H5 dev server 等）
    "/api/**": { cors: true },
    // 热搜接口不缓存，否则 POST 写入后 GET 仍返回旧数据
    "/api/hot-searches": { swr: false, cache: false, cors: true },
    "/api/resource-request": { swr: false, cache: false, cors: true },
    // 豆瓣热搜不做 SWR（服务端已有 cache 逻辑）
    "/api/douban-hot": { swr: false, cache: false, cors: true },
    // 密码门接口不缓存，确保 POST body 正常处理
    "/api/auth/**": { swr: false, cache: false, cors: true },
    // 资源库后台接口不缓存，避免 401 或旧清单被缓存
    "/api/admin/**": { swr: false, cache: false, cors: true },
    // 课程列表与领取接口：后台保存后要立刻生效，不能被下面的 /** SWR 缓存 1 小时
    "/api/courses": { swr: false, cache: false, cors: true },
    "/api/courses/**": { swr: false, cache: false, cors: true },
    // 搜索接口依赖 Cookie 鉴权，禁止缓存避免 401 被缓存
    "/api/search": { swr: false, cache: false, cors: true },
    // 图片代理不做 SWR，避免错误响应被缓存
    "/api/img": { swr: false, cache: false, cors: true },
    // 后台上传的封面：文件名是内容哈希，响应自己带 immutable 强缓存，客户端/微信端会长期复用。
    // **不能**再套 /** 的 SWR：上传完成的瞬间前端就会预览，这时读到的空响应会被缓存一小时，
    // 小程序里就表现为「后台换了封面，前台一直是旧的/空白」。
    "/uploads/**": { swr: false, cache: false },
    // 最近搜索 / 资源清单：写入后要立刻读到，不能被 /** 的 SWR 包一层
    "/api/recent-searches": { swr: false, cache: false, cors: true },
    "/api/my-resources": { swr: false, cache: false, cors: true },
    // SEO 落地页：服务端渲染真实结果，缓存 1 小时，避免爬虫反复触发上游请求
    "/s/**": { swr: 3600 },
    // 后台页不进索引
    "/admin/**": { headers: { "X-Robots-Tag": "noindex, nofollow" } },
    // 课程后台：不进索引，也不做页面缓存，保证打开就是最新数据
    "/manage-5i/**": {
      swr: false,
      cache: false,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    },
    // 站点地图与 robots 常变，短缓存
    "/sitemap.xml": { swr: 600 },
    "/robots.txt": { swr: 600 },
    "/**": { swr: 3600 },
  },
  runtimeConfig: {
    // server-only 配置
    searchPassword: process.env.SEARCH_PASSWORD || "",
    priorityChannels: channelsConfig.priorityChannels,
    defaultChannels: channelsConfig.defaultChannels,
    defaultConcurrency: channelsConfig.defaultConcurrency,
    pluginTimeoutMs: channelsConfig.pluginTimeoutMs,
    cacheEnabled: true,
    cacheTtlMinutes: channelsConfig.cacheTtlMinutes,
    public: {
      apiBase: "/api",
      // 站点主域名：canonical / og:url / sitemap / JSON-LD 全部依赖它
      // 换域名时只改环境变量 NUXT_PUBLIC_SITE_URL，不要改代码
      siteUrl:
        process.env.NUXT_PUBLIC_SITE_URL ||
        process.env.SITE_URL ||
        "https://mctd.online",
      // 百度统计站点 ID：tongji.baidu.com 添加网站后，统计代码 hm.js? 后面的 32 位串。
      // 留空则不注入任何统计脚本；填了才生效（改环境变量即可，无需改代码）
      baiduTongjiId: process.env.NUXT_PUBLIC_BAIDU_TONGJI_ID || "",
      // 向前端暴露默认频道清单
      tgDefaultChannels: channelsConfig.defaultChannels,

      // 小程序/运营端可通过 /api/client-config 动态下发配置
      opsMode: process.env.OPS_MODE || "prod",
      announcement: process.env.ANNOUNCEMENT || "",
      // 默认不让普通用户改 API Base（运营版建议内置）
      allowUserSetApiBase: process.env.ALLOW_USER_SET_API_BASE === "true",
      // 默认不展示“来源/插件/频道”复杂设置（运营版建议收口）
      allowUserPickSources: process.env.ALLOW_USER_PICK_SOURCES === "true",
      // 合规考虑：默认关闭 TG 来源（需要时再开）
      enableTg: process.env.ENABLE_TG === "true",
      // 广告位（可选）
      weixinBannerUnitId: process.env.WEIXIN_BANNER_UNIT_ID || "",
      weixinRewardUnitId: process.env.WEIXIN_REWARD_UNIT_ID || "",
      weixinInterstitialUnitId: process.env.WEIXIN_INTERSTITIAL_UNIT_ID || "",
      // 原生模板广告位（精品列表内嵌）
      weixinNativeUnitId: process.env.WEIXIN_NATIVE_UNIT_ID || "",
      uniadBannerAdpid: process.env.UNIAD_BANNER_ADPID || "",
    },
  },
});

