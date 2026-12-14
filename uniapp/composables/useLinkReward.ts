import { computed, onUnmounted, ref } from "vue";
import { onHide, onShow } from "@dcloudio/uni-app";
import { createRewardPlayer, supportRewardAd } from "../utils/rewardAd";
import { reportFlow } from "../utils/miniappFlow";
import { getJson, setJson } from "../utils/storage";

const KEY = "panhub_uni.linkRewardUntil";
export const REWARD_MINUTES = 10;
const duration = REWARD_MINUTES * 60000;
const unlocked = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function refresh(until = Number(getJson(KEY, 0))) {
  if (timer) clearTimeout(timer);
  const left = until - Date.now();
  unlocked.value = left > 0 && left <= duration;
  if (unlocked.value) timer = setTimeout(() => refresh(), left);
}

export function useLinkReward(place: "search" | "course" | "resources", unit: () => string) {
  // 搜索复制按次请求，精品和资源清单仍可使用十分钟权益。
  const player = createRewardPlayer(place === "search" ? { cooldownMs: 0 } : undefined);
  const needsCatalogAd = computed(() => supportRewardAd() && !unlocked.value);
  const needsAd = computed(() => {
    // #ifdef MP-WEIXIN
    if (place === "search") return true;
    // #endif
    return needsCatalogAd.value;
  });
  const adUnavailable = ref(false);
  let active = true;
  refresh();
  onShow(() => {
    player.setVisible(true);
    refresh();
  });
  onHide(() => player.setVisible(false));
  onUnmounted(() => {
    active = false;
    player.dispose();
  });

  function preload() {
    if (needsAd.value) player.preload(unit());
  }

  async function allowLink(): Promise<boolean> {
    adUnavailable.value = false;
    if (!needsAd.value) return true;
    reportFlow(place, "ad_request");
    const result = await player.show(unit());
    if (!active) return false;
    if (result.ok) {
      const until = Date.now() + duration;
      setJson(KEY, until);
      refresh(until);
      reportFlow(place, "ad_complete");
      return true;
    }
    if (result.reason === "busy") return false;
    if (result.reason === "closed-early") {
      reportFlow(place, "ad_skip");
      uni.showToast({ title: "未看完广告，本次未解锁", icon: "none" });
      return false;
    }
    // 无广告时只放行本次，不发放连续复制权益。
    adUnavailable.value = true;
    if (result.reason === "unsupported") {
      console.warn("[rewardAd] 当前微信环境不支持激励视频，请检查真机和基础库版本");
    }
    reportFlow(place, "ad_" + result.reason.replace(/-/g, "_"));
    return true;
  }

  return { needsAd, needsCatalogAd, preload, allowLink, adUnavailable };
}

export function useLinkCopy(place: "search" | "resources", unit: () => string) {
  const { needsAd, needsCatalogAd, preload, allowLink, adUnavailable } = useLinkReward(place, unit);
  const copiedKey = ref("");
  const copyingKey = ref("");
  let retryUrl = "";
  let retryUntil = 0;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  async function copyItem(link: string) {
    const url = String(link || "").trim();
    if (!url || copyingKey.value) return;
    copyingKey.value = url;
    reportFlow(place, "copy_tap");
    try {
      // 仅剪贴板写入失败时，为已完播的同一链接保留一次重试机会。
      const retry = url === retryUrl && Date.now() < retryUntil;
      retryUrl = "";
      if (!retry && !(await allowLink())) return;
      if (!retry && place === "search" && needsAd.value && !adUnavailable.value) {
        retryUrl = url;
        retryUntil = Date.now() + duration;
      }
      await new Promise<void>((resolve, reject) => {
        uni.setClipboardData({ data: url, showToast: false, success: () => resolve(), fail: reject });
      });
      retryUrl = "";
      reportFlow(place, "copy_ok");
      copiedKey.value = url;
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => { copiedKey.value = ""; }, 1600);
      if (place === "search" && adUnavailable.value) {
        uni.showToast({ title: "广告暂不可用，链接已复制", icon: "none", duration: 1800 });
      } else {
        uni.showToast({ title: "链接已复制", icon: "success", duration: 1000 });
      }
    } catch {
      reportFlow(place, "copy_failed");
      uni.showToast({ title: "复制失败，请重试", icon: "none" });
    } finally {
      copyingKey.value = "";
    }
  }

  onUnmounted(() => {
    if (copiedTimer) clearTimeout(copiedTimer);
  });

  return { needsAd, needsCatalogAd, preload, copyItem, copiedKey, copyingKey };
}
