import { isMiniappBlockedSearchTerm, isMiniappDisplayableTerm } from "./miniappSafety";

export const SHARE_COVER = "/static/panhub-share.png";

declare const wx: { reportEvent?: (name: string, data: Record<string, string>) => void };

export type Place = "home" | "empty" | "search" | "category" | "course" | "poster" | "resources";

/** 只记录固定步骤和来源，不记录搜索词、剪贴板、网盘地址或提取码。 */
export function reportFlow(place: Place, step: string) {
  // #ifdef MP-WEIXIN
  try {
    if (typeof wx !== "undefined") wx.reportEvent?.("panhub_flow", { place, step });
  } catch {
    // 未配置自定义事件时不影响主流程。
  }
  // #endif
}

export function decodeParam(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return value.trim();
  }
}

export function shareableTerm(term: string): string {
  const text = term.trim();
  return isMiniappDisplayableTerm(text) && !isMiniappBlockedSearchTerm(text) &&
    !/[\r\n]|https?:|magnet:|ed2k:|提取码|密码/i.test(text) ? text : "";
}

export function searchShare(term: string) {
  const safe = shareableTerm(term);
  const query = safe ? "from=search&kw=" + encodeURIComponent(safe) : "from=home";
  return {
    title: safe ? "一起找「" + safe + "」的资料" : "盘搜 · 搜资料，逛精品",
    path: "/pages/index/index?" + query,
    query,
  };
}

export function categoryShare(name: string) {
  const query = name ? "from=category&cat=" + encodeURIComponent(name) : "from=category";
  return {
    title: name ? "盘搜精品 · " + name + "资料合集" : "盘搜精品 · 学习和办公资料合集",
    path: "/pages/discover/index?" + query,
    query,
  };
}
