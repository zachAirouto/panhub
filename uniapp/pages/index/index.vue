<template>
  <view class="container">
    <view class="hero">
      <view class="search-bar">
        <input
          class="search-input"
          type="text"
          v-model="kw"
          confirm-type="search"
          placeholder="搜你想搜的"
          placeholder-style="color:#9ca3af"
          @confirm="onSearch" />
        <view class="search-btn" :class="{ busy: loading }" @click="onSearch">
          {{ loading ? "检索中" : "搜索" }}
        </view>
      </view>

      <view v-if="searched" class="hero-foot">
        <text class="hero-note">{{ loading ? "正在搜索…" : shareSnapshot.term }}</text>
        <view class="hero-foot-right">
          <text v-if="loading" class="hero-link" @click="cancelSearch">取消</text>
          <template v-else-if="searched">
            <text class="hero-count">{{ shareSnapshot.total }} 条</text>
            <text class="hero-link" @click="resetSearch">回首页</text>
          </template>
        </view>
      </view>

      <view v-if="locked" class="notice">搜索已上锁，需要先解锁</view>
      <view v-if="error" class="error-text">{{ error }}</view>
      <view v-if="clientConfig.announcement" class="notice">{{ clientConfig.announcement }}</view>
      <view v-if="showDevInfo" class="dev-row">
        <text class="muted">
          <text v-if="clientConfig.featureFlags.allowUserPickSources">来源 {{ sourceLabel }} · </text>
          并发 {{ settings.concurrency }} · 超时 {{ settings.pluginTimeoutMs }}ms
          <text v-if="settings.refresh"> · 强刷</text>
        </text>
      </view>
    </view>

    <view v-if="searched && !visibleGroups.length && !loading" class="band empty">
      <text class="empty-title">{{ error ? "暂时无法获取结果" : "没有找到匹配结果" }}</text>
      <text class="empty-desc">换个关键词再试试。</text>
      <text v-if="error && !locked" class="hero-link" @click="onSearch">重新搜索</text>
    </view>

    <template v-if="showHomeBlocks">
      <view v-if="HOME_SUGGEST_ENABLED && !searched && history.length" class="continue-row">
        <text class="continue-label">上次搜过</text>
        <text class="continue-term" @click="quickSearch(history[0])">{{ history[0] }}</text>
        <text class="block-more" @click="clearHistory">清除记录</text>
      </view>

      <view v-if="HOME_PICKS_ENABLED" class="band picks">
        <view class="block-head">
          <text class="block-title">今日精品</text>
          <text class="block-more" @click="openCatalog">全部精品 ›</text>
        </view>
        <view v-for="it in picks" :key="it.id" class="pick" @click="openPick(it)">
          <view class="pick-cover" :style="coverStyle(it.cover)">
            <image v-if="it.coverUrl && !missingImages[it.id]" class="pick-image"
              :src="resolveAssetUrl(it.coverUrl)" mode="aspectFill" @error="missingImages[it.id] = true" />
            <text v-else class="pick-initial">{{ it.category.slice(0, 2) }}</text>
          </view>
          <view class="pick-body">
            <text class="pick-title">{{ it.title }}</text>
            <view class="pick-meta">
              <text>{{ it.category }}</text>
              <text class="pick-label" :class="{ free: !(needsCatalogAd && needsCourseAd(it.unlockType)) }">
                {{ (needsCatalogAd && needsCourseAd(it.unlockType)) ? "看广告领取" : "免费领取" }}
              </text>
            </view>
          </view>
          <text class="pick-arrow">›</text>
        </view>
        <view v-if="!picks.length" class="catalog-link" @click="openCatalog">
          {{ catalogLoading ? "正在加载精品…" : "按分类浏览资料 ›" }}
        </view>
      </view>

      <view v-if="HOME_SUGGEST_ENABLED" class="band">
        <view class="block-head">
          <text class="block-title">热门主题</text>
          <text class="block-more" @click="rotateTopics">换一批</text>
        </view>
        <view class="topic-wrap">
          <view v-for="t in visibleTopics" :key="t" class="topic" @click="quickSearch(t)">{{ t }}</view>
        </view>
      </view>
      <view v-if="HOME_SUGGEST_ENABLED && recentList.length" class="band">
        <view class="block-head"><text class="block-title">大家在搜</text></view>
        <view class="history-wrap">
          <view v-for="term in recentList" :key="term" class="history-chip" @click="quickSearch(term)">
            {{ term }}
          </view>
        </view>
      </view>
    </template>

    <view v-if="platformFilters.length > 0" class="band">
      <view class="block-head results-head">
        <text class="reward-note">{{ needsAd ? "每次看完广告，自动复制所选链接" : "可直接复制链接" }}</text>
        <!-- #ifdef MP-WEIXIN -->
        <button v-if="shareTerm" class="share-results" open-type="share">分享搜索结果</button>
        <!-- #endif -->
      </view>
      <view class="filter-row">
        <scroll-view class="filter-scroll" scroll-x :show-scrollbar="false">
          <view class="filter-inner">
            <view
              class="chip"
              :class="{ active: filterPlatform === 'all' }"
              @click="filterPlatform = 'all'">
              全部
            </view>
            <view
              v-for="p in platformFilters"
              :key="p"
              class="chip"
              :class="{ active: filterPlatform === p }"
              @click="filterPlatform = p">
              {{ platformName(p) }}
            </view>
          </view>
        </scroll-view>
        <picker :range="sortLabels" :value="sortIndex" @change="onSortChange">
          <view class="sort-chip">{{ sortLabels[sortIndex] }}</view>
        </picker>
      </view>
    </view>

    <view v-for="group in visibleGroups" :key="group.type" class="band">
      <view v-if="group.type === 'mine'" class="mine-banner">
        <text class="mine-banner-icon">★</text>
        <text class="mine-banner-text">精选内容 · 优先展示</text>
        <text class="mine-banner-count">{{ group.items.length }} 条</text>
      </view>
      <view class="group-head">
        <view class="group-left">
          <image class="group-icon" :src="group.icon" mode="aspectFit" />
          <text class="group-name">{{ group.name }}</text>
          <text class="group-count">{{ group.items.length }}</text>
        </view>
        <view class="dot" :style="{ background: group.color }" />
      </view>

      <view class="items">
        <view
          v-for="(item, idx) in group.visibleItems"
          :key="item.url + ':' + idx"
          class="item"
          :class="{ 'mine-item': group.type === 'mine' }">
          <text v-if="group.type === 'mine'" class="mine-tag">精选推荐</text>
          <text class="item-note">{{ item.note || "未命名条目" }}</text>
          <view class="item-meta">
            <text class="item-url">{{ displayLinkText(item.url) }}</text>
            <text v-if="item.datetime" class="item-time">{{ formatTime(item.datetime) }}</text>
          </view>
          <view class="item-foot">
            <view class="item-tags">
              <text v-if="item.password" class="item-pwd" @click.stop="copyPassword(item.password)">
                提取码 {{ item.password }}
              </text>
              <text v-else-if="item.source" class="item-src">来源 {{ item.source }}</text>
            </view>
            <button class="copy-btn" :class="{ done: copiedKey === item.url }" :disabled="!!copyingKey"
              @click="copyItem(item.url)">
              <text class="copy-btn-text">{{ copyingKey === item.url ? "处理中…" : copiedKey === item.url ? "已复制" : needsAd ? "看广告复制链接" : "复制链接" }}</text>
            </button>
          </view>
        </view>
      </view>

      <view v-if="group.items.length > initialVisible" class="more-row">
        <view class="more-btn" @click="toggleGroup(group.type)">
          {{ expandedSet.has(group.type) ? "收起" : `展开另外 ${group.items.length - initialVisible} 条` }}
        </view>
      </view>
    </view>

    <view v-if="SHOW_FOOTER_NOTE" class="footer-note">索引自第三方公开页面，请自行核实内容与权利归属。</view>

    <!-- 微信小程序：Banner 广告位（可选） -->
    <!-- #ifdef MP-WEIXIN -->
    <view
      v-if="clientConfig.ads.weixinBannerUnitId"
      class="card"
      style="margin-top: 18rpx; padding: 0;">
      <ad :unit-id="clientConfig.ads.weixinBannerUnitId"></ad>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad, onShow, onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";
import { fetchAuthStatus } from "../../api/auth";
import { recordHotSearch } from "../../api/hot";
import { fetchRecentSearches, recordRecentSearch } from "../../api/recent";
import { searchMergedByTypeWithHandle } from "../../api/search";
import type { MergedLinkItem, MergedLinks } from "../../types/api";
import type { SearchSource } from "../../types/settings";
import { usePanhubSettings } from "../../composables/usePanhubSettings";
import { useClientConfig } from "../../composables/useClientConfig";
import { useLinkCopy } from "../../composables/useLinkReward";
import { loadCatalog } from "../../api/courses";
import { coverStyle, type CourseItem } from "../../config/courses.data";
import { featuredCourses, needsCourseAd } from "../../utils/featuredCourses";
import { decodeParam, reportFlow, searchShare, shareableTerm, SHARE_COVER } from "../../utils/miniappFlow";
import { resolveAssetUrl } from "../../utils/assetUrl";
import { platformColor, platformIcon, platformName, normalizePlatform } from "../../utils/platform";
import { getJson, getString, setJson, setString, STORAGE_KEYS } from "../../utils/storage";
import { isDevMode } from "../../utils/env";
import { mergeMyResourcesFirst } from "../../utils/myResources";
import { isMiniappDisplayableTerm, maskLinkForDisplay } from "../../utils/miniappSafety";
import { normalizeRecentTerms, RECENT_LIMIT } from "../../utils/recentTerms";

function normalizePlatformType(type: string): string {
  return normalizePlatform(type || "");
}

const kw = ref("");
const loading = ref(false);
const searched = ref(false);
const error = ref("");
const locked = ref(false);
const elapsedMs = ref(0);
const merged = ref<MergedLinks>({});

const history = ref<string[]>([]);
/** 全站最近搜索（服务端汇总所有人的搜索词） */
const recentTerms = ref<string[]>([]);

const apiBase = ref("");

/**
 * 首屏展示的主题词：固定白名单，不拉服务端热词。
 * 服务端热词来自全网搜索，容易混入影视、小说类关键词，是审核最容易判成「资源站」的地方。
 */
const HOT_TOPICS = [
  "高等数学",
  "线性代数",
  "概率论",
  "计算机二级",
  "毕业论文",
  "自媒体运营",
  "教资笔试",
  "公考申论",
  "考研政治",
  "数据结构",
  "Python 基础",
  "Excel 教程",
  "PPT 模板",
  "简历模板",
  "面试技巧",
  "学术论文",
];

/** 主题词一屏 6 个，点「换一批」往后轮换 */
const TOPIC_PAGE = 6;
const topicOffset = ref(0);
const visibleTopics = computed(() => {
  const n = HOT_TOPICS.length;
  const out: string[] = [];
  for (let i = 0; i < Math.min(TOPIC_PAGE, n); i++) {
    out.push(HOT_TOPICS[(topicOffset.value + i) % n]!);
  }
  return out;
});

function rotateTopics() {
  topicOffset.value = (topicOffset.value + TOPIC_PAGE) % HOT_TOPICS.length;
}

type ShareOutcome = "none" | "results" | "empty" | "error";

const shareSnapshot = ref<{ term: string; outcome: ShareOutcome; total: number }>({
  term: "",
  outcome: "none",
  total: 0,
});

const showDevInfo = computed(() => isDevMode());

// 合规整改（2026-12-21）：首页「今日精品」临时下架，待平台审核通过后再恢复。
// 恢复方式：把下面的 false 改为 true，重新打包上传即可；数据与逻辑均保留，无需其它改动。
const HOME_PICKS_ENABLED = false;
// 合规整改（2026-12-21）：首页「热门主题 / 大家在搜 / 上次搜过」临时下架，词条来自服务端、含版权与擦边风险。
// 恢复方式：把下面的 false 改为 true，重新打包上传即可。
const HOME_SUGGEST_ENABLED = false;
// 合规整改（2026-12-21）：首页底部版权声明提示临时隐藏，避免审核误判为"提供侵权内容"。
// 恢复方式：把下面的 false 改为 true，重新打包上传即可。
const SHOW_FOOTER_NOTE = false;

const showHomeBlocks = computed(() => !searched.value || (!loading.value && !visibleGroups.value.length));
const picks = ref<CourseItem[]>([]);
const missingImages = ref<Record<string, boolean>>({});
const catalogLoading = ref(true);

async function refreshPicks() {
  const res = await loadCatalog(apiBase.value);
  // 内置演示条目不一定能在真实服务器领取，首页只展示来自后台的资料。
  picks.value = res.source === "remote" ? featuredCourses(res.items) : [];
  catalogLoading.value = false;
}

function openCatalog() {
  reportFlow(searched.value ? "empty" : "home", "all_tap");
  // 合规整改：精品 tab 已从底部导航移除，回退到工具箱（仍为有效 tab）。
  uni.switchTab({ url: "/pages/tools/index" });
}

function openPick(it: CourseItem) {
  reportFlow(searched.value ? "empty" : "home", "pick_tap");
  uni.navigateTo({ url: "/pages/course/detail?id=" + encodeURIComponent(it.id) });
}

function copyPassword(password: string) {
  if (copyingKey.value || !password) return;
  uni.setClipboardData({
    data: password,
    success: () => uni.showToast({ title: "提取码已复制", icon: "none" }),
    fail: () => uni.showToast({ title: "复制失败，请重试", icon: "none" }),
  });
}

function resetSearch() {
  shareSnapshot.value = { term: "", outcome: "none", total: 0 };
  searched.value = false;
  merged.value = {};
  error.value = "";
  filterPlatform.value = "all";
  expandedSet.value = new Set();
  kw.value = "";
  uni.pageScrollTo({ scrollTop: 0, duration: 220, fail: () => {} });
}

const { settings, loadAll, saveSettings } = usePanhubSettings();
const {
  clientConfig,
  loadFromStorage: loadClientConfig,
  refreshFromServer: refreshClientConfig,
  getEffectiveApiBase,
} = useClientConfig();

const { needsAd, needsCatalogAd, preload, copyItem, copiedKey, copyingKey } = useLinkCopy(
  "search", () => clientConfig.value.ads.weixinRewardUnitId
);
const initialVisible = 3;
const expandedSet = ref<Set<string>>(new Set());
const filterPlatform = ref<string>("all");
const activeAbort = ref<null | (() => void)>(null);

const sortLabels = ["默认排序", "最新发布", "最早发布", "名称 A→Z", "名称 Z→A"];
const sortIndex = ref(0);

// 仅分享已经成功执行的查询，避免把输入框中尚未提交的文字发给好友。
const shareTerm = computed(() => shareSnapshot.value.outcome === "results"
  ? shareableTerm(shareSnapshot.value.term) : "");

const sortType = computed(() => {
  switch (sortIndex.value) {
    case 1:
      return "date-desc";
    case 2:
      return "date-asc";
    case 3:
      return "name-asc";
    case 4:
      return "name-desc";
    default:
      return "default";
  }
});

const sourceLabel = computed(() => {
  const s: SearchSource = settings.value.source || "all";
  return s === "plugin" ? "插件" : s === "tg" ? "TG" : "全部";
});

function normalizeSourceByFlags() {
  // 运营/合规开关：禁用 TG 时，避免 UI 显示为 TG 但实际被强制走插件
  if (!clientConfig.value.featureFlags.enableTg && settings.value.source === "tg") {
    settings.value.source = "plugin";
    saveSettings();
  }
}

function loadConfig() {
  apiBase.value = getEffectiveApiBase();
  if (isDevMode()) {
    try {
      // eslint-disable-next-line no-console
      console.log("[panhub-uni] apiBase =", apiBase.value);
    } catch {}
  }
}

function loadHistory() {
  const list = getJson<string[]>(STORAGE_KEYS.history, []);
  history.value = Array.isArray(list) ? list.filter(isMiniappDisplayableTerm).slice(0, 20) : [];
}

function pushHistory(term: string) {
  const t = (term || "").trim();
  if (!t) return;
  if (!isMiniappDisplayableTerm(t)) return;
  const next = [t, ...history.value.filter((x) => x !== t)].slice(0, 20);
  history.value = next;
  setJson(STORAGE_KEYS.history, next);
}

function clearHistory() {
  history.value = [];
  setJson(STORAGE_KEYS.history, []);
}

const recentList = computed(() => recentTerms.value.filter(shareableTerm).slice(0, 8));

async function loadRecentTerms() {
  const base = (apiBase.value || "").trim();
  if (!base) return;
  try {
    const items = await fetchRecentSearches(base, RECENT_LIMIT);
    recentTerms.value = normalizeRecentTerms(items, RECENT_LIMIT);
  } catch {
    // 接口不可用时不展示全站词条
  }
}

function ensureApiBase(): string | null {
  const base = (apiBase.value || "").trim();
  if (!base) {
    uni.showToast({ title: "接口地址未配置", icon: "none" });
    return null;
  }
  return base;
}

async function refreshAuthStatus() {
  const base = ensureApiBase();
  if (!base) return;
  try {
    const st = await fetchAuthStatus(base);
    locked.value = !!st.locked;
  } catch {
    // ignore
  }
}

function normalizeSearchSettings() {
  // 防止用户把两个来源都清空导致无法搜索
  if (
    (settings.value.enabledPlugins?.length || 0) === 0 &&
    (settings.value.enabledTgChannels?.length || 0) === 0
  ) {
    settings.value.source = "plugin";
  }
}

async function onSearch() {
  if (loading.value || copyingKey.value) return;
  const base = ensureApiBase();
  if (!base) return;

  normalizeSearchSettings();

  if (locked.value) {
    uni.showToast({ title: "搜索已上锁", icon: "none" });
    return;
  }

  const term = (kw.value || "").trim();
  if (!term) {
    error.value = "请输入关键词";
    return;
  }

  shareSnapshot.value = { term, outcome: "none", total: 0 };
  loading.value = true;
  uni.pageScrollTo({ scrollTop: 0, duration: 150, fail: () => {} });
  searched.value = true;
  error.value = "";
  elapsedMs.value = 0;
  merged.value = {};
  expandedSet.value = new Set();
  filterPlatform.value = "all";
  activeAbort.value = null;

  const start = Date.now();
  try {
    const allowPick = !!clientConfig.value.featureFlags.allowUserPickSources;
    let src: SearchSource = allowPick
      ? settings.value.source || "all"
      : clientConfig.value.featureFlags.enableTg
        ? "all"
        : "plugin";

    // enableTg=false 时，无论用户怎么选，都只允许走插件来源
    if (!clientConfig.value.featureFlags.enableTg && src !== "plugin") src = "plugin";
    const handle = searchMergedByTypeWithHandle(base, {
      kw: term,
      src,
      conc: settings.value.concurrency,
      pluginTimeoutMs: settings.value.pluginTimeoutMs,
      refresh: !!settings.value.refresh,
      // 运营模式（allowUserPickSources=false）下不传 plugins/channels，让服务端使用默认配置
      plugins:
        allowPick && src !== "tg" ? settings.value.enabledPlugins : undefined,
      channels:
        allowPick && src !== "plugin" ? settings.value.enabledTgChannels : undefined
    });
    activeAbort.value = handle.abort;
    const respRaw: any = await handle.promise;
    // 兼容两种返回：
    // 1) 直接业务体 { code, message, data }
    // 2) request 包裹体 { statusCode, headers, data: { code, message, data } }
    const payloadCandidate =
      respRaw &&
      typeof respRaw === "object" &&
      "statusCode" in respRaw &&
      "data" in respRaw
        ? respRaw.data
        : respRaw;
    const resp: any =
      typeof payloadCandidate === "string"
        ? (() => {
            try {
              return JSON.parse(payloadCandidate);
            } catch {
              return { code: -1, message: "invalid response" };
            }
          })()
        : payloadCandidate || {};

    const codeNum =
      typeof resp.code === "number"
        ? resp.code
        : typeof resp.code === "string"
          ? Number(resp.code)
          : NaN;
    const mergedByType = (resp?.data?.merged_by_type || resp?.merged_by_type || {}) as MergedLinks;
    const hasMerged =
      mergedByType &&
      typeof mergedByType === "object" &&
      Object.keys(mergedByType).length > 0;

    // 小程序端偶发返回体类型不稳定：只要包含 merged_by_type，就按成功处理
    if (!(codeNum === 0 || hasMerged)) {
      error.value = String(resp?.message || "请求失败");
      shareSnapshot.value = { term, outcome: "error", total: 0 };
      return;
    }

    // 自有资源优先：把命中项作为独立分组插到最前，接口返回的分组一条不动
    merged.value = mergeMyResourcesFirst(mergedByType || {}, term);
    // 默认展开所有平台，避免用户误以为“结果没显示全”
    expandedSet.value = new Set(
      Object.keys(merged.value || {}).map((k) => normalizePlatformType(k))
    );
    let linkTotal = 0;
    for (const k of Object.keys(merged.value || {})) {
      const arr = (merged.value as Record<string, unknown>)[k];
      if (Array.isArray(arr)) linkTotal += arr.length;
    }
    shareSnapshot.value = {
      term,
      outcome: linkTotal > 0 ? "results" : "empty",
      total: linkTotal,
    };
    reportFlow("search", linkTotal > 0 ? "results" : "empty");
    if (linkTotal > 0) preload();
    pushHistory(term);
    if (shareableTerm(term)) {
      recordHotSearch(base, term);
      recordRecentSearch(base, term);
    }
  } catch (e: any) {
    if (e?.name === "AbortError") {
      searched.value = false;
      uni.showToast({ title: "已取消", icon: "none", duration: 800 });
      return;
    }
    shareSnapshot.value = {
      term: (kw.value || "").trim(),
      outcome: "error",
      total: 0,
    };
    const msg = e?.data?.message || e?.message || "请求失败";
    error.value = msg;
    // 401：需要解锁
    if (e?.statusCode === 401 || String(msg).includes("locked")) {
      locked.value = true;
      uni.showToast({ title: "服务端开启了搜索密码", icon: "none" });
    }
  } finally {
    activeAbort.value = null;
    elapsedMs.value = Date.now() - start;
    loading.value = false;
  }
}

function cancelSearch() {
  try {
    activeAbort.value?.();
  } catch {}
}

function quickSearch(term: string) {
  kw.value = term;
  onSearch();
}

function shortUrl(url: string): string {
  const u = String(url || "");
  if (u.length <= 46) return u;
  return `${u.slice(0, 28)}...${u.slice(-14)}`;
}

function displayLinkText(url: string): string {
  return shortUrl(maskLinkForDisplay(url));
}

function formatTime(s: string): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toTimestamp(s?: string): number {
  if (!s) return 0;
  const t = new Date(s).getTime();
  return Number.isFinite(t) ? t : 0;
}

function compareName(a?: string, b?: string): number {
  return String(a || "").localeCompare(String(b || ""), "zh-Hans-CN-u-co-pinyin");
}

function sortItems(items: MergedLinkItem[]): MergedLinkItem[] {
  const type = sortType.value;
  const copy = [...items];
  if (type === "date-desc") {
    copy.sort((x, y) => toTimestamp(y.datetime) - toTimestamp(x.datetime));
  } else if (type === "date-asc") {
    copy.sort((x, y) => toTimestamp(x.datetime) - toTimestamp(y.datetime));
  } else if (type === "name-asc") {
    copy.sort((x, y) => compareName(x.note, y.note));
  } else if (type === "name-desc") {
    copy.sort((x, y) => compareName(y.note, x.note));
  }
  return copy;
}

type Group = {
  type: string;
  name: string;
  color: string;
  icon: string;
  items: MergedLinkItem[];
  visibleItems: MergedLinkItem[];
};

const allGroups = computed<Group[]>(() => {
  const list: Group[] = [];
  const m = merged.value || {};
  for (const [type, items] of Object.entries(m)) {
    const t = normalizePlatform(type);
    if (!Array.isArray(items) || items.length === 0) continue;
    const sorted = sortItems(items as MergedLinkItem[]);
    const expanded = expandedSet.value.has(t);
    const visibleItems = expanded ? sorted : sorted.slice(0, initialVisible);
    list.push({
      type: t,
      name: platformName(t),
      color: platformColor(t),
      icon: platformIcon(t),
      items: sorted,
      visibleItems
    });
  }
  list.sort((a, b) => {
    // 精选内容固定置顶，其余仍按条数排序
    if (a.type === "mine" && b.type !== "mine") return -1;
    if (b.type === "mine" && a.type !== "mine") return 1;
    return b.items.length - a.items.length;
  });
  return list;
});

const platformFilters = computed(() => {
  const set = new Set<string>();
  for (const g of allGroups.value) set.add(g.type);
  return Array.from(set);
});

const visibleGroups = computed(() => {
  if (filterPlatform.value === "all") return allGroups.value;
  return allGroups.value.filter((g) => g.type === filterPlatform.value);
});

function toggleGroup(type: string) {
  const set = new Set(expandedSet.value);
  if (set.has(type)) set.delete(type);
  else set.add(type);
  expandedSet.value = set;
}

function onSortChange(e: any) {
  const idx = Number(e?.detail?.value || 0);
  sortIndex.value = Math.max(0, Math.min(sortLabels.length - 1, idx));
}

let incoming = "";

onLoad((query) => {
  const term = decodeParam(query?.kw);
  if (query?.from === "search") {
    incoming = shareableTerm(term);
    if (incoming) reportFlow("search", "share_open");
  } else if (query?.from === "home") {
    reportFlow("home", "share_open");
  }
  kw.value = query?.from === "search" ? incoming : term;
});

onShow(() => {
  loadClientConfig();
  loadAll();
  loadConfig();
  loadHistory();
  normalizeSourceByFlags();
  void refreshPicks();
  void loadRecentTerms();
  refreshClientConfig().catch(() => {});

  const pending = getString(STORAGE_KEYS.pendingSearchTerm, "").trim();
  if (pending) setString(STORAGE_KEYS.pendingSearchTerm, "");
  const term = incoming || pending;
  incoming = "";
  void refreshAuthStatus();
  if (term) quickSearch(term);
});

function shareCurrent() {
  reportFlow(shareTerm.value ? "search" : "home", "share_intent");
  return searchShare(shareTerm.value);
}

onShareAppMessage(() => {
  const { title, path } = shareCurrent();
  return { title, path, imageUrl: SHARE_COVER };
});

onShareTimeline(() => {
  const { title, query } = shareCurrent();
  return { title, query, imageUrl: SHARE_COVER };
});
</script>

<style scoped lang="scss">
.container {
  padding: 0;
  background: #fff;
  min-height: 100vh;
}
.hero, .band {
  padding: 24rpx 32rpx;
}
.band {
  border-top: 14rpx solid #f4f6f8;
}
.block-head, .continue-row, .pick, .pick-meta {
  display: flex;
  align-items: center;
}
.block-head {
  justify-content: space-between;
}
.block-title {
  font-size: 17px;
  font-weight: 700;
  color: #172337;
}
.block-more, .continue-row, .reward-note {
  font-size: 13px;
  color: #596879;
}
.block-more {
  line-height: 68rpx;
}
.continue-row {
  padding: 0 32rpx 16rpx;
  margin-top: -12rpx;
  gap: 20rpx;
}
.continue-term, .hero-note, .history-chip {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.continue-term {
  flex: 1;
  min-width: 0;
  color: #116f54;
}
.picks {
  padding-top: 16rpx;
  padding-bottom: 12rpx;
}
.pick {
  gap: 22rpx;
  padding: 22rpx 0;
}
.pick + .pick {
  border-top: 1px solid #edf0f2;
}
.pick-cover, .pick-image {
  width: 126rpx;
  height: 108rpx;
  border-radius: 8px;
}
.pick-cover {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pick-initial {
  font-size: 16px;
  font-weight: 700;
  color: white;
  text-shadow: 0 1px 4px rgba(0,0,0,.35);
}
.pick-body {
  flex: 1;
  min-width: 0;
}
.pick-title {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  word-break: break-all;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
}
.pick-meta {
  gap: 16rpx;
  margin-top: 10rpx;
  font-size: 12px;
  color: #627084;
}
.pick-label {
  color: #99500b;
}
.pick-label.free, .hero-link {
  color: #097856;
}
.pick-arrow {
  color: #8995a4;
  font-size: 20px;
}
.catalog-link {
  color: #536477;
  font-size: 14px;
  padding: 24rpx 0;
}
.results-head {
  margin-bottom: 18rpx;
  gap: 12rpx;
}
.share-results {
  margin: 0;
  padding: 0;
  flex: none;
  background: transparent;
  color: #067450;
  font-size: 13px;
}
.share-results::after, .copy-btn::after {
  border: none;
}
.search-bar {
  height: 100rpx;
  border: 2rpx solid #0b8962;
  display: flex;
  align-items: center;
  padding: 0 8rpx 0 26rpx;
  background: #fff;
  border-radius: 18rpx;
}

.search-input {
  flex: 1;
  height: 100%;
  min-width: 0;
  font-size: 15px;
  color: #111827;
}

.search-btn {
  flex-shrink: 0;
  height: 78rpx;
  min-width: 86rpx;
  padding: 0 30rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12rpx;
  background: #087c58;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
}

.search-btn.busy {
  opacity: 0.65;
}

.hero-foot {
  margin-top: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.hero-note {
  font-size: 14px;
  color: #536477;
}

.hero-link {
  font-size: 13px;
  line-height: 32px;
  color: #087c58;
}

.hero-foot-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.hero-count {
  font-size: 22rpx;
  color: #9ca3af;
}

.notice {
  margin-top: 16rpx;
  padding: 14rpx 18rpx;
  border-radius: 16rpx;
  background: rgba(37, 99, 235, 0.06);
  font-size: 23rpx;
  color: #374151;
  line-height: 1.5;
}

.error-text {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #dc2626;
  line-height: 1.5;
}

.dev-row {
  margin-top: 12rpx;
  font-size: 21rpx;
}

/* ---------- 自有资源结果置顶 ---------- */
.mine-banner {
  margin: -4rpx 0 20rpx;
  padding: 16rpx 20rpx;
  border-radius: 16rpx;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(234, 88, 12, 0.06));
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.mine-banner-icon {
  font-size: 26rpx;
  color: #ea580c;
}

.mine-banner-text {
  flex: 1;
  font-size: 23rpx;
  color: #b45309;
  font-weight: 600;
}

.mine-banner-count {
  font-size: 21rpx;
  color: #d97706;
}

.mine-item {
  padding-left: 20rpx;
  border-left: 6rpx solid #f59e0b;
  background: rgba(245, 158, 11, 0.035);
}

.mine-tag {
  display: inline-block;
  margin-bottom: 10rpx;
  padding: 6rpx 16rpx;
  border-radius: 10rpx;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #ffffff;
  font-size: 20rpx;
  font-weight: 600;
}

/* ---------- 主题 ---------- */
.topic-wrap {
  margin-top: 22rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.topic {
  flex: 0 0 calc((100% - 28rpx) / 3);
  text-align: center;
  padding: 16rpx 0;
  border-radius: 16rpx;
  background: rgba(37, 99, 235, 0.06);
  color: #1d4ed8;
  font-size: 13px;
}

/* ---------- 最近搜索 ---------- */
.history-wrap {
  margin-top: 22rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.history-chip {
  max-width: 90%;
  padding: 12rpx 24rpx;
  border-radius: 999rpx;
  border: 1px solid rgba(17, 24, 39, 0.08);
  background: #fafafa;
  color: #4b5563;
  font-size: 24rpx;
}

/* ---------- 筛选 ---------- */
.filter-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.filter-scroll {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}

.filter-inner {
  display: flex;
  gap: 12rpx;
  padding-right: 6rpx;
}

.chip {
  flex-shrink: 0;
  padding: 12rpx 26rpx;
  border-radius: 999rpx;
  background: #f4f5f8;
  color: #4b5563;
  font-size: 24rpx;
}

.chip.active {
  background: #2563eb;
  color: #ffffff;
  font-weight: 500;
}

.sort-chip {
  flex-shrink: 0;
  padding: 12rpx 22rpx;
  border-radius: 999rpx;
  border: 1px solid rgba(17, 24, 39, 0.1);
  color: #6b7280;
  font-size: 22rpx;
}

/* ---------- 结果 ---------- */
.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 18rpx;
  border-bottom: 1px solid rgba(17, 24, 39, 0.06);
}

.group-left {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.group-icon {
  width: 36rpx;
  height: 36rpx;
}

.group-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #111827;
}

.group-count {
  font-size: 21rpx;
  color: #9ca3af;
  padding: 2rpx 12rpx;
  border-radius: 999rpx;
  background: rgba(17, 24, 39, 0.05);
}

.dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 999rpx;
}

.items {
  display: flex;
  flex-direction: column;
}

.item {
  padding: 24rpx 0;
  border-bottom: 1px dashed rgba(17, 24, 39, 0.08);
}

.item:last-child {
  border-bottom: none;
  padding-bottom: 6rpx;
}

.item-note {
  display: block;
  font-size: 27rpx;
  font-weight: 500;
  color: #111827;
  line-height: 1.5;
}

.item-meta {
  margin-top: 8rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.item-url {
  font-size: 22rpx;
  color: #9ca3af;
}

.item-time {
  flex-shrink: 0;
  font-size: 21rpx;
  color: #b0b5bd;
}

.item-foot {
  margin-top: 18rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.item-tags {
  flex: 1;
  min-width: 0;
}

.item-pwd {
  display: inline-block;
  padding: 8rpx 18rpx;
  border-radius: 10rpx;
  background: rgba(180, 83, 9, 0.08);
  font-size: 22rpx;
  color: #b45309;
}

.item-src {
  font-size: 21rpx;
  color: #b0b5bd;
}

/* 复制区：整块可点，不再是角落里的小胶囊 */
.copy-btn {
  flex-shrink: 0;
  margin: 0;
  min-width: 220rpx;
  min-height: 42px;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
  background: #087c58;
  transition: opacity 0.15s ease;
}

.copy-btn:active {
  opacity: 0.78;
}

.copy-btn.done {
  background: #10b981;
  box-shadow: 0 4rpx 10rpx rgba(16, 185, 129, 0.22);
}

.copy-btn-text {
  font-size: 26rpx;
  font-weight: 500;
  color: #ffffff;

}

.more-row {
  margin-top: 18rpx;
}

.more-btn {
  padding: 18rpx 0;
  border-radius: 16rpx;
  background: rgba(37, 99, 235, 0.05);
  color: #2563eb;
  font-size: 23rpx;
  text-align: center;
}

/* ---------- 空态与页脚 ---------- */
.empty {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.empty-title {
  font-size: 27rpx;
  font-weight: 600;
  color: #111827;
}

.empty-desc {
  font-size: 23rpx;
  color: #596879;
  line-height: 1.6;
}

.footer-note {
  margin: 28rpx 8rpx 0;
  padding-bottom: calc(48rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
  font-size: 21rpx;
  color: #b0b5bd;
  text-align: center;
  line-height: 1.5;
}
</style>
