const BLOCKED_SEARCH_PATTERN =
  /电影|电视剧|综艺|动漫|动画|番剧|美剧|韩剧|日剧|泰剧|纪录片|未删减|全集|磁力|种子|torrent|bt下载|在线看片|网盘资源|阿甘|三体|狂飙|漫剧|短剧|后宫|甄嬛传|擦边|写真|成人|b站|影视|网盘|破解|盗版/i;

const BLOCKED_DISPLAY_PATTERN =
  /电影|电视剧|综艺|动漫|动画|番剧|美剧|韩剧|日剧|泰剧|纪录片|全集|磁力|种子|torrent|bt下载|在线看片|资源|小说|电子书|听书|评书|漫画|numberblock|阿甘|漫剧|短剧|后宫|甄嬛传|擦边|写真|成人|b站|影视|网盘|破解|盗版/i;

export function isMiniappBlockedSearchTerm(term: string): boolean {
  return BLOCKED_SEARCH_PATTERN.test(String(term || "").trim());
}

export function isMiniappDisplayableTerm(term: string): boolean {
  const text = String(term || "").trim();
  if (!text || text.length > 32) return false;
  return !BLOCKED_DISPLAY_PATTERN.test(text);
}

export function maskLinkForDisplay(url: string): string {
  const value = String(url || "").trim();
  if (!value) return "";

  try {
    const parsed = new URL(value);
    const host = parsed.host.replace(/^www\./, "");
    return `公开链接索引 · ${host}`;
  } catch {
    if (value.startsWith("magnet:") || value.startsWith("ed2k://")) {
      return "链接类型已隐藏";
    }
    return "公开链接索引";
  }
}
