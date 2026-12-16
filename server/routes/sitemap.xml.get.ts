import { defineEventHandler, setHeader } from "h3";
import { getSeoKeywords } from "../utils/seoKeywords";
import { readCourses, WEB_CHANNEL_ALIASES } from "../utils/adminCourses";
import { GUIDES } from "../../config/guides";

/**
 * 动态站点地图 /sitemap.xml
 *
 * - 首页 / API 文档 / 关键词落地页
 * - 关键词来自「精选主题词 + 站内热搜」，只收有真实搜索意图的词
 * - 域名取自 runtimeConfig.public.siteUrl，换域名不用改代码
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const siteUrl = (config.public?.siteUrl as string) || "";
  const base = siteUrl.replace(/\/$/, "");
  const today = new Date().toISOString().split("T")[0];

  /**
   * 0 结果的落地页会输出 noindex（见 pages/s/[kw].vue）。
   * 若这种页仍留在 sitemap 里，等于主动向搜索引擎提交低质页，
   * 会拉低整站质量分。某词恢复有结果后，从这里移除即可。
   *
   * 名单依据 scripts/probe-landing-counts.mjs 的实测结果数：
   * 小于 10 条真实结果的页面不进 sitemap（纪录片 1、系统镜像 1、
   * 综艺 0、游戏资源 0）。这些页仍可从站内导航进入，只是不主动提交。
   */
  const SITEMAP_EXCLUDE = new Set(["综艺", "游戏资源", "纪录片", "系统镜像"]);

  // 注意：不收录 /api —— robots.txt 里 Disallow: /api/，两者不能自相矛盾。
  const urls: { loc: string; priority: number; changefreq: string }[] = [
    { loc: `${base}/`, priority: 1.0, changefreq: "daily" },
  ];

  // 工具词 / 教程词专题页：原创教程，内容稳定，长期 SEO 流量入口。
  urls.push({ loc: `${base}/guide/`, priority: 0.7, changefreq: "weekly" });
  for (const g of GUIDES) {
    urls.push({
      loc: `${base}/guide/${g.slug}`,
      priority: 0.75,
      changefreq: "monthly",
    });
  }

  // 精选频道页：内容最实（每页十几到几十条真实资源），优先级仅次于首页。
  // 只收 webEnabled 的频道，slug 与 /channels/ 路由保持一致。
  try {
    const file = await readCourses();
    for (const category of file.categories.filter((c) => c.webEnabled)) {
      const slug = WEB_CHANNEL_ALIASES[category.id] || category.id;
      urls.push({
        loc: `${base}/channels/${slug}`,
        priority: 0.9,
        changefreq: "daily",
      });
    }
  } catch {
    // 频道数据异常时至少保留首页与关键词页
  }

  try {
    const keywords = await getSeoKeywords();
    for (const item of keywords.slice(0, 200)) {
      if (SITEMAP_EXCLUDE.has(item.kw)) continue;
      urls.push({
        loc: `${base}/s/${encodeURIComponent(item.kw)}`,
        priority: item.count > 0 ? 0.8 : 0.6,
        changefreq: "weekly",
      });
    }
  } catch {
    // 关键词池异常时至少保证首页可收录
  }

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    urls
      .map(
        (u) =>
          `<url><loc>${u.loc}</loc><lastmod>${today}</lastmod>` +
          `<changefreq>${u.changefreq}</changefreq>` +
          `<priority>${u.priority.toFixed(1)}</priority></url>`
      )
      .join("") +
    `</urlset>`;

  setHeader(event, "content-type", "application/xml; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=600");
  return body;
});
