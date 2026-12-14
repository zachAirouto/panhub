/**
 * 插屏广告封装（微信小程序）
 *
 * 用在「复制链接之后」这类高频、轻量的动作上。
 *
 * 为什么不用激励视频：复制是 3 秒的动作，弹 15 秒视频用户直接流失；
 * 插屏 3 秒可跳过，才是这个场景的正确广告形态。
 *
 * 频控（必须做，否则用户会被逼走）：
 *  - 当天前 2 次复制不弹，先让用户顺利用起来
 *  - 之后每天最多弹 3 次
 *  - 两次之间至少隔 5 分钟
 *
 * 广告位 unit-id 优先取服务端下发（WEIXIN_INTERSTITIAL_UNIT_ID），
 * 没配就静默跳过，绝不影响复制这个核心动作。
 */

import { getJson, setJson } from "./storage";

/** 兜底插屏广告位 ID：服务端没下发时用这个 */
export const INTERSTITIAL_AD_UNIT_ID = "";

const STATE_KEY = "panhub_uni.adInterstitial";

/** 当天前几次复制不弹广告 */
const FREE_ACTIONS = 2;
/** 每天最多弹几次 */
const DAILY_LIMIT = 3;
/** 两次插屏的最小间隔 */
const MIN_INTERVAL_MS = 5 * 60 * 1000;

interface AdFreqState {
  /** 哪一天，格式 YYYY-MM-DD，跨天自动重置 */
  day: string;
  /** 当天复制次数 */
  actions: number;
  /** 当天已弹次数 */
  shown: number;
  /** 上次弹出时间戳 */
  last: number;
}

const instances = new Map<string, any>();

function todayKey(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function readState(): AdFreqState {
  const fallback: AdFreqState = { day: todayKey(), actions: 0, shown: 0, last: 0 };
  const st = getJson<AdFreqState | null>(STATE_KEY, null);
  if (!st || typeof st !== "object") return fallback;
  if (st.day !== todayKey()) return fallback;
  return {
    day: st.day,
    actions: Number(st.actions) || 0,
    shown: Number(st.shown) || 0,
    last: Number(st.last) || 0,
  };
}

function writeState(st: AdFreqState): void {
  setJson(STATE_KEY, st);
}

export function resolveInterstitialUnitId(unitId?: string): string {
  return String(unitId || INTERSTITIAL_AD_UNIT_ID || "").trim();
}

export function supportInterstitial(): boolean {
  const w: any = (globalThis as any).wx;
  return !!w && typeof w.createInterstitialAd === "function";
}

export function canUseInterstitial(unitId?: string): boolean {
  return !!resolveInterstitialUnitId(unitId) && supportInterstitial();
}

function getInstance(unitId: string): any | null {
  const id = resolveInterstitialUnitId(unitId);
  if (!id) return null;
  const cached = instances.get(id);
  if (cached) return cached;
  try {
    const w: any = (globalThis as any).wx;
    const ad = w.createInterstitialAd({ adUnitId: id });
    instances.set(id, ad);
    ad.onError?.((err: any) => {
      console.warn("[interstitialAd] 广告错误", err);
    });
    return ad;
  } catch (e) {
    console.warn("[interstitialAd] 创建实例失败", e);
    return null;
  }
}

/**
 * 记一次「复制」动作，并按频控决定要不要弹插屏。
 * 调用时机：复制成功之后（不要挡在复制之前）。
 *
 * @returns 是否真的展示了广告
 */
export async function maybeShowInterstitial(unitId?: string): Promise<boolean> {
  const st = readState();
  st.actions += 1;

  if (!canUseInterstitial(unitId)) {
    writeState(st);
    return false;
  }

  const now = Date.now();
  const tooEarly = st.actions <= FREE_ACTIONS;
  const overLimit = st.shown >= DAILY_LIMIT;
  const tooSoon = st.last > 0 && now - st.last < MIN_INTERVAL_MS;

  if (tooEarly || overLimit || tooSoon) {
    writeState(st);
    return false;
  }

  const ad = getInstance(unitId || "");
  if (!ad) {
    writeState(st);
    return false;
  }

  st.shown += 1;
  st.last = now;
  writeState(st);

  try {
    await ad.show();
    return true;
  } catch {
    try {
      await ad.load();
      await ad.show();
      return true;
    } catch (e) {
      console.warn("[interstitialAd] 展示失败", e);
      // 没放出来就把这一次额度退回，别白白吃掉
      const back = readState();
      back.shown = Math.max(0, back.shown - 1);
      writeState(back);
      return false;
    }
  }
}

/** 调试用：清空频控状态（后台/设置页可调用） */
export function resetInterstitialFreq(): void {
  writeState({ day: todayKey(), actions: 0, shown: 0, last: 0 });
}
