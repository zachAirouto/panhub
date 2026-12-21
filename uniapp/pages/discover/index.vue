<template>
  <view class="page">
    <!-- 合规整改（2026-12-21）：精品库临时下架，待平台审核通过后再恢复 -->
    <view v-if="CATALOG_OFFLINE" class="offline-state">
      <text class="offline-icon">📚</text>
      <text class="offline-title">资料整理中</text>
      <text class="offline-desc">内容升级中，暂时无法浏览，敬请期待</text>
    </view>
    <block v-else>
    <!-- 顶部：精品资源库 -->
    <view class="hero">
      <view class="hero-glow"></view>
      <view class="hero-top">
        <view class="hero-copy">
          <text class="hero-title">精品资源库</text>
          <text class="hero-sub">{{ heroSub }}</text>
        </view>
        <button class="share-btn" open-type="share" hover-class="none">
          <text class="share-ico">↗</text>
          <text class="share-txt">{{ activeCat === ALL ? "分享精品" : "分享分类" }}</text>
        </button>
      </view>

      <view class="hero-stats">
        <view class="hero-stat">
          <text class="stat-num">{{ freeCount }}</text>
          <text class="stat-name">限时免费</text>
        </view>
        <view class="stat-line"></view>
        <view class="hero-stat">
          <text class="stat-num">{{ totalViews }}</text>
          <text class="stat-name">次领取</text>
        </view>
      </view>

      <view class="hero-search">
        <text class="search-icon">🔍</text>
        <input
          class="search-input"
          v-model="keyword"
          type="text"
          placeholder="搜副业、技能、学习资料"
          placeholder-class="ph"
          confirm-type="search"
        />
        <text v-if="keyword" class="search-clear" @click="keyword = ''">✕</text>
      </view>
    </view>

    <!-- 频道筛选 -->
    <view class="panel">
      <scroll-view scroll-x :scroll-into-view="activeCategoryId" class="cats" :show-scrollbar="false">
        <view class="cats-inner">
          <view
            v-for="(c, i) in catList"
            :id="'channel-' + i"
            :key="c.id"
            class="cat"
            :class="{ on: c.name === activeCat }"
            @click="activeCat = c.name"
          >
            <text class="cat-ico">{{ c.icon }}</text>
            <text class="cat-txt">{{ c.name }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 区块标题 -->
    <view class="section-head">
      <view class="section-left">
        <text class="section-bar"></text>
        <text class="section-title">{{ activeCat === ALL ? "为你精选" : activeCat }}</text>
      </view>
      <text class="section-count">{{ sectionMeta }}</text>
    </view>

    <!-- 双列瀑布流 -->
    <view class="waterfall">
      <view class="col">
        <view v-for="it in colLeft" :key="it.id" class="course-card" @click="openItem(it)">
          <view class="card-cover" :style="coverStyle(it.cover) + ';' + coverHeight(it)">
            <image v-if="it.coverUrl && !missingImages[it.id]" class="cover-img" :src="resolveAssetUrl(it.coverUrl)"
              mode="aspectFill" @error="missingImages[it.id] = true" />
            <text v-else class="cover-headline">{{ coverHeadline(it.title) }}</text>
            <view class="cover-badge" :class="'u-' + it.unlockType">
              {{ unlockLabel(it.unlockType) }}
            </view>
          </view>
          <view class="card-body">
            <text class="card-title">{{ it.title }}</text>
            <view class="card-foot">
              <text class="pill" :class="'u-' + it.unlockType">{{ it.category }}</text>
              <text class="foot-num">{{ formatViews(it.views) }} 次领取</text>
            </view>
          </view>
        </view>
      </view>

      <view class="col">
        <view v-for="it in colRight" :key="it.id" class="course-card" @click="openItem(it)">
          <view class="card-cover" :style="coverStyle(it.cover) + ';' + coverHeight(it)">
            <image v-if="it.coverUrl && !missingImages[it.id]" class="cover-img" :src="resolveAssetUrl(it.coverUrl)"
              mode="aspectFill" @error="missingImages[it.id] = true" />
            <text v-else class="cover-headline">{{ coverHeadline(it.title) }}</text>
            <view class="cover-badge" :class="'u-' + it.unlockType">
              {{ unlockLabel(it.unlockType) }}
            </view>
          </view>
          <view class="card-body">
            <text class="card-title">{{ it.title }}</text>
            <view class="card-foot">
              <text class="pill" :class="'u-' + it.unlockType">{{ it.category }}</text>
              <text class="foot-num">{{ formatViews(it.views) }} 次领取</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 原生模板广告：只有配了 unit-id 才渲染，加载失败自动隐藏 -->
    <!-- #ifdef MP-WEIXIN -->
    <view v-if="nativeUnitId" class="native-ad">
      <ad-custom :unit-id="nativeUnitId" ad-intervals="30" @error="onAdError"></ad-custom>
    </view>
    <!-- #endif -->

    <view v-if="!filtered.length && !loading" class="empty">
      <text class="empty-title">这个分类还没有内容</text>
      <text class="empty-sub">换个分类或清空搜索词看看</text>
    </view>

    <view class="footer-note">
      部分资料需观看视频广告。链接来自第三方网盘，请自行核实内容与权利归属。
    </view>
    </block>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { onLoad, onShareAppMessage, onShareTimeline, onShow } from "@dcloudio/uni-app";
import { loadCatalog } from "../../api/courses";
import { categoryShare, decodeParam, reportFlow, SHARE_COVER } from "../../utils/miniappFlow";
import {
  coverHeadline,
  coverStyle,
  FALLBACK_CATEGORIES,
  enabledFallbackCourses,
  formatViews,
  UNLOCK_LABEL,
  type CourseCategory,
  type CourseItem,
  type UnlockType,
} from "../../config/courses.data";
import { useClientConfig } from "../../composables/useClientConfig";
import { resolveAssetUrl } from "../../utils/assetUrl";

// 合规整改（2026-12-21）：精品库临时下架，待平台审核通过后再恢复。
// 恢复方式：把下面的 true 改为 false，重新打包上传即可；数据与逻辑均保留。
const CATALOG_OFFLINE = true;

const ALL = "全部";
let sharedCategory = "";

const { getEffectiveApiBase, clientConfig } = useClientConfig();

/** 原生模板广告：没配 unit-id 或加载失败时整块不占位 */
const adBroken = ref(false);
const nativeUnitId = computed(() =>
  adBroken.value ? "" : clientConfig.value.ads.weixinNativeUnitId || ""
);

function onAdError() {
  adBroken.value = true;
}

/** 封面加载失败的条目：退回渐变底 + 标题，别让卡片留一片空白 */
const missingImages = ref<Record<string, boolean>>({});

const keyword = ref("");
const activeCat = ref(ALL);
const categories = ref<CourseCategory[]>([...FALLBACK_CATEGORIES.filter((c) => c.enabled)]);
const items = ref<CourseItem[]>([...enabledFallbackCourses()]);
const loading = ref(true);

const catList = computed<CourseCategory[]>(() => [
  { id: "all", name: ALL, icon: "🗂", desc: "", enabled: true, sort: 0 },
  ...categories.value,
]);

const activeCategoryId = computed(() => "channel-" + catList.value.findIndex((c) => c.name === activeCat.value));

const heroSub = computed(() => items.value.length + " 份资料 · " + categories.value.length + " 个分类");

const freeCount = computed(
  () => items.value.filter((x) => x.unlockType === "free").length
);

const totalViews = computed(() => {
  const n = items.value.reduce((s, x) => s + (Number(x.views) || 0), 0);
  return formatViews(n);
});

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return items.value.filter((it) => {
    if (activeCat.value !== ALL && it.category !== activeCat.value) return false;
    if (!kw) return true;
    const hay = `${it.title} ${it.desc} ${(it.tags || []).join(" ")} ${it.category}`.toLowerCase();
    return hay.includes(kw);
  });
});

const sectionMeta = computed(() => filtered.value.length + " 份");

/** 双列分配：按顺序奇偶分，保证两列数量接近 */
const colLeft = computed(() => filtered.value.filter((_, i) => i % 2 === 0));
const colRight = computed(() => filtered.value.filter((_, i) => i % 2 === 1));

const HEIGHTS = [140, 168, 128, 152, 176, 134];

/** 用 id 派生一个稳定的封面高度，做出瀑布流的错落感 */
function coverHeight(it: CourseItem): string {
  let h = 0;
  for (let i = 0; i < it.id.length; i += 1) h = (h * 31 + it.id.charCodeAt(i)) % 997;
  return `height:${HEIGHTS[h % HEIGHTS.length]}px;`;
}

function unlockLabel(t: UnlockType): string {
  return UNLOCK_LABEL[t] || "限时免费";
}

function openItem(it: CourseItem) {
  reportFlow("category", "pick_tap");
  uni.navigateTo({
    url: `/pages/course/detail?id=${encodeURIComponent(it.id)}`,
  });
}

onLoad((query) => {
  if (query?.from === "category") {
    sharedCategory = decodeParam(query.cat);
    reportFlow("category", "share_open");
  }
});

function shareCurrent() {
  reportFlow("category", "share_intent");
  return categoryShare(activeCat.value === ALL ? "" : activeCat.value);
}

onShareAppMessage(() => {
  const { title, path } = shareCurrent();
  return { title, path, imageUrl: SHARE_COVER };
});

onShareTimeline(() => {
  const { title, query } = shareCurrent();
  return { title, query, imageUrl: SHARE_COVER };
});

async function load() {
  loading.value = true;
  try {
    const res = await loadCatalog(getEffectiveApiBase());
    items.value = res.items;
    categories.value = res.categories.filter((c) => c.enabled);
    const desired = sharedCategory || activeCat.value;
    sharedCategory = "";
    activeCat.value = categories.value.some((c) => c.name === desired) ? desired : ALL;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
onShow(() => {
  if (!loading.value) load();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f5f8;
  padding-bottom: 20px;
}

/* 合规整改：精品库临时下架提示态 */
.offline-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 70vh;
  padding: 40px 32px;
}
.offline-icon {
  font-size: 96rpx;
  margin-bottom: 32rpx;
}
.offline-title {
  font-size: 36rpx;
  font-weight: 600;
  color: #1b1b23;
  margin-bottom: 16rpx;
}
.offline-desc {
  font-size: 26rpx;
  color: #8b90a0;
  text-align: center;
  line-height: 1.6;
}

/* ===== 顶部 ===== */
.hero {
  position: relative;
  padding: 18px 16px 40px;
  background: linear-gradient(150deg, #1b1b23 0%, #2b2b35 58%, #3a3226 100%);
  overflow: hidden;
}
.hero-glow {
  position: absolute;
  right: -40px;
  top: -60px;
  width: 190px;
  height: 190px;
  border-radius: 95px;
  background: radial-gradient(circle, rgba(201, 169, 97, 0.42) 0%, rgba(201, 169, 97, 0) 70%);
}
.hero-top {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.hero-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.hero-title {
  font-size: 21px;
  font-weight: 800;
  color: #f6efe0;
}
.hero-sub {
  font-size: 11.5px;
  color: rgba(246, 239, 224, 0.58);
}
.share-btn {
  margin: 0;
  padding: 0;
  width: 88px;
  height: 36px;
  line-height: 1;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(201, 169, 97, 0.45);
  flex-shrink: 0;
}
.share-btn::after {
  border: none;
}
.share-ico {
  font-size: 12px;
  color: #c9a961;
}
.share-txt {
  font-size: 11.5px;
  color: #e6d6ae;
}

.hero-stats {
  position: relative;
  display: flex;
  align-items: center;
  margin-top: 13px;
  gap: 14px;
}
.hero-stat {
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.stat-num {
  font-size: 15px;
  font-weight: 700;
  color: #e6d6ae;
}
.stat-name {
  font-size: 10.5px;
  color: rgba(246, 239, 224, 0.5);
}
.stat-line {
  width: 1px;
  height: 10px;
  background: rgba(246, 239, 224, 0.16);
}

.hero-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  margin-top: 12px;
  padding: 0 12px;
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.9);
}
.search-icon {
  font-size: 12px;
  opacity: 0.45;
}
.search-input {
  flex: 1;
  font-size: 12.5px;
  color: #1f2937;
}
.ph {
  color: #9ca3af;
  font-size: 12.5px;
}
.search-clear {
  font-size: 11px;
  color: #9ca3af;
  padding: 3px;
}

/* ===== 筛选面板 ===== */
.panel {
  position: relative;
  margin: -30px 12px 0;
  padding: 12px 0 9px;
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 10px 26px rgba(24, 24, 32, 0.09);
}
.cats {
  margin-top: 2px;
  white-space: nowrap;
}
.cats-inner {
  display: flex;
  padding: 0 12px 2px;
}
.cat {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 13px;
  margin-right: 7px;
  border-radius: 14px;
  background: #f2f3f7;
  border: 1px solid transparent;
  flex-shrink: 0;
}
.cat-ico {
  font-size: 13px;
  line-height: 1;
  opacity: 0.9;
}
.cat-txt {
  font-size: 12.5px;
  color: #5a6270;
  font-weight: 500;
}
.cat.on {
  background: linear-gradient(135deg, #c9a961, #b3904c);
  box-shadow: 0 4px 10px rgba(201, 169, 97, 0.34);
}
.cat.on .cat-txt {
  color: #ffffff;
  font-weight: 700;
}

/* ===== 区块标题 ===== */
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 14px 8px;
}
.section-left {
  display: flex;
  align-items: center;
  gap: 6px;
}
.section-bar {
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: #c9a961;
}
.section-title {
  font-size: 14px;
  font-weight: 700;
  color: #1b1b23;
}
.section-count {
  font-size: 10.5px;
  color: #b0b4be;
}

/* ===== 瀑布流 ===== */
.waterfall {
  display: flex;
  gap: 9px;
  padding: 0 11px;
  align-items: flex-start;
}
.col {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

.course-card {
  background: #ffffff;
  border-radius: 13px;
  overflow: hidden;
  box-shadow: 0 6px 16px rgba(24, 24, 32, 0.06);
}
.card-cover {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  box-sizing: border-box;
}
.cover-img {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
}
.cover-headline {
  font-size: 16px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.96);
  line-height: 1.35;
  text-align: center;
  z-index: 1;
}
.cover-badge {
  position: absolute;
  left: 0;
  top: 0;
  font-size: 10px;
  color: #ffffff;
  padding: 3px 8px;
  border-radius: 0 0 9px 0;
  z-index: 2;
}
.cover-badge.u-free {
  background: #e08a24;
}
.cover-badge.u-ad {
  background: #7c5cff;
}
.cover-badge.u-share {
  background: #12b7f5;
}
.cover-badge.u-vip {
  background: #ff5d8f;
}

.card-body {
  padding: 9px 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card-title {
  font-size: 13px;
  font-weight: 600;
  color: #16171c;
  line-height: 1.42;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.pill {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  flex-shrink: 0;
  background: #f4f5f8;
  color: #8b8f99;
}
.pill.u-free {
  color: #b07c1c;
  background: #fdf4e3;
}
.pill.u-ad {
  color: #7c5cff;
  background: #f0edff;
}
.pill.u-share {
  color: #0f9cd6;
  background: #e6f6fd;
}
.pill.u-vip {
  color: #ff4d7d;
  background: #ffeaf0;
}
.foot-num {
  font-size: 10px;
  color: #b0b4be;
  flex-shrink: 0;
}

/* 空态 */
.empty {
  padding: 44px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.empty-title {
  font-size: 14px;
  color: #6b7280;
}
.empty-sub {
  font-size: 12px;
  color: #9ca3af;
}

.footer-note {
  padding: 20px 22px 8px;
  font-size: 11px;
  color: #9ca3af;
  line-height: 1.65;
  text-align: center;
}

/* 原生模板广告块 */
.native-ad {
  margin: 14px 12px 0;
  border-radius: 14px;
  overflow: hidden;
}
</style>
