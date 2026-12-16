import { BaseAsyncPlugin, registerGlobalPlugin } from "./manager";
import type { SearchResult } from "../types/models";
import { ofetch } from "ofetch";
import { load } from "cheerio";

/**
 * 小云搜索（yunso.net）—— 来源：fish2018/pansou 的 yunso 插件移植。
 *
 * 接口返回 HTML 片段，网盘链接在 <a url="..."> 属性里是明文（无需 pansou 那套解密），
 * 提取码在 data 属性的 pa / pwd 字段。实测 2026-12 可用（pan.quark.cn 直链）。
 */
const SEARCH_API = "https://www.yunso.net/api/Core/search2";
const SEARCH_PAGE = "https://www.yunso.net/index/user/s";

function determineLinkType(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("pan.quark.cn")) return "quark";
  if (u.includes("pan.baidu.com")) return "baidu";
  if (u.includes("alipan.com") || u.includes("aliyundrive.com")) return "aliyun";
  if (u.includes("pan.xunlei.com")) return "xunlei";
  if (u.includes("cloud.189.cn")) return "tianyi";
  if (u.includes("drive.uc.cn")) return "uc";
  if (u.includes("115.com") || u.includes("115cdn.com")) return "115";
  if (u.includes("caiyun.139.com") || u.includes("yun.139.com")) return "mobile";
  if (u.includes("123pan.com")) return "123";
  if (u.includes("mypikpak.com")) return "pikpak";
  return "others";
}

interface YunsoResp {
  code: number;
  msg?: string;
  data?: string;
}

/** 解析小云返回的 HTML 片段（导出便于单测） */
export function parseYunsoHtml(html: string): SearchResult[] {
  const $ = load(html);
  const out: SearchResult[] = [];
  const seen = new Set<string>();

  $(".sr-card").each((_i, card) => {
    // 真实结构：<u class="sr-link"><a url="...">标题</a></u>，sr-link 在父级 u 上
    const a = $(card).find(".sr-link a");
    if (!a.length) return;
    const title = a.text().trim();
    const url = (a.attr("url") || "").trim();
    if (!title || !url || !/^https?:\/\//.test(url)) return;
    if (seen.has(url)) return;
    seen.add(url);

    let code = (a.attr("pa") || a.attr("pwd") || "").trim();
    if (!code) {
      const m = /(?:提取码|密码|pwd|code)\s*[:：]?\s*([0-9a-zA-Z_-]{3,8})/i.exec(
        $(card).text()
      );
      if (m) code = m[1];
    }

    const dt = $(card).find(".sr-time").parent().text().trim();
    const typeImg = $(card).find("img.sr-type").attr("src") || "";
    const mType = /\/(\d+)\.webp/.exec(typeImg);
    out.push({
      message_id: "",
      unique_id: `yunso-${$(card).attr("id") || out.length}`,
      channel: "",
      datetime: /^\d{4}-\d{2}-\d{2}/.test(dt) ? dt.slice(0, 19) : "",
      title,
      content: `来源:小云搜索${mType ? ` 类型:${mType[1]}` : ""}`,
      links: [{ type: determineLinkType(url), url, password: code }],
    });
  });

  return out;
}

export class YunsoPlugin extends BaseAsyncPlugin {
  constructor() {
    super("yunso", 3);
  }

  override async search(
    keyword: string,
    ext?: Record<string, any>
  ): Promise<SearchResult[]> {
    const timeout = Math.max(3000, Number((ext as any)?.__plugin_timeout_ms) || 8000);
    const params = new URLSearchParams({
      requestID: "",
      mode: "90002",
      scope_content: "0",
      stype: "",
      wd: keyword,
      uk: "",
      page: "1",
      limit: "20",
      screen_filetype: "",
    });

    // 参数全在 query string 里；GET 与 POST 服务端都支持，用 GET 更稳（避免 ofetch 空 body 问题）
    const resp = await ofetch<YunsoResp>(`${SEARCH_API}?${params.toString()}`, {
      method: "GET",
      headers: {
        accept: "application/json, text/plain, */*",
        "accept-language": "zh-CN,zh;q=0.9",
        origin: "https://www.yunso.net",
        referer: `${SEARCH_PAGE}?wd=${encodeURIComponent(keyword)}`,
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/136.0.0.0 Safari/537.36",
        "x-requested-with": "XMLHttpRequest",
      },
      timeout,
    }).catch(() => undefined);

    if (!resp || resp.code !== 0 || !resp.data) return [];
    return parseYunsoHtml(resp.data);
  }
}

registerGlobalPlugin(new YunsoPlugin());
