<template>
  <view class="page">
    <!-- 加载中 -->
    <view v-if="!item" class="loading">
      <text class="loading-text">{{ loading ? "加载中…" : "内容不存在或已下架" }}</text>
      <view v-if="!loading" class="back-btn" @click="goBack">返回列表</view>
    </view>

    <template v-else>
      <!-- 封面 -->
      <view class="hero" :style="coverStyle(item.cover)">
        <image v-if="item.coverUrl && !heroBroken" class="hero-img" :src="resolveAssetUrl(item.coverUrl)"
          mode="aspectFill" @error="heroBroken = true" />
        <template v-else>
          <text class="hero-headline">{{ coverHeadline(item.title) }}</text>
          <text class="hero-cat">{{ item.category }}</text>
        </template>
        <view class="hero-badge" :class="'u-' + item.unlockType">
          {{ unlockLabel }}
        </view>
      </view>

      <view class="body">
        <text class="title">{{ item.title }}</text>

        <view class="meta">
          <text class="meta-cat">{{ item.category }}</text>
          <text class="meta-dot">·</text>
          <text class="meta-text">{{ formatViews(item.views) }} 次领取</text>
          <text class="meta-dot">·</text>
          <text class="meta-text">{{ typeLabel }}</text>
        </view>

        <view v-if="item.tags && item.tags.length" class="tags">
          <text v-for="(t, i) in item.tags" :key="i" class="tag">{{ t }}</text>
        </view>

        <text v-if="item.desc" class="lead">{{ item.desc }}</text>

        <!-- 正文 -->
        <view class="section">
          <view class="section-head">
            <text class="section-bar"></text>
            <text class="section-title">资源介绍</text>
          </view>
          <text
            v-for="(p, i) in paragraphs"
            :key="i"
            class="para"
            :class="{ 'para-head': p.charAt(0) === '【' }"
          >{{ p }}</text>
        </view>

        <!-- 说明 -->
        <view class="notice">
          <text class="notice-title">领取说明</text>
          <text class="notice-line">1. 领取资料无需付款。</text>
          <text class="notice-line">2. {{ requiresVideo ? "看完一次视频广告，" + REWARD_MINUTES + " 分钟内可连续领取精品。" : "领取后可复制网盘地址和提取码。" }}</text>
          <text class="notice-line">3. 链接来自第三方网盘，本站不存储、不上传任何文件。</text>
          <text class="notice-line">4. 若链接失效，可稍后再来或反馈给管理员。</text>
        </view>

        <!-- 同频道推荐 -->
        <view v-if="related.length" class="section">
          <view class="section-head">
            <text class="section-bar"></text>
            <text class="section-title">同频道还有</text>
          </view>
          <view class="rel-list">
            <view v-for="r in related" :key="r.id" class="rel-item" @click="openRelated(r.id)">
              <view class="rel-cover" :style="coverStyle(r.cover)">
                <image
                  v-if="r.coverUrl && !missingImages[r.id]"
                  class="rel-img"
                  :src="resolveAssetUrl(r.coverUrl)"
                  mode="aspectFill"
                  @error="missingImages[r.id] = true" />
                <text v-else class="rel-head">{{ coverHeadline(r.title) }}</text>
              </view>
              <view class="rel-body">
                <text class="rel-title">{{ r.title }}</text>
                <text class="rel-meta">{{ r.category }} · {{ formatViews(r.views) }} 次领取</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view class="bottom-hold"></view>

      <!-- 底部操作 -->
      <view class="bottom-bar">
        <view class="bottom-inner">
          <view class="share-mini" @click="openPoster">
            <text class="share-mini-ico">▤</text>
            <text class="share-mini-txt">海报</text>
          </view>
          <button class="share-mini" open-type="share" hover-class="none">
            <text class="share-mini-ico">↗</text>
            <text class="share-mini-txt">分享</text>
          </button>
          <view class="bottom-info">
            <text class="bottom-label">{{ got ? "已领取" : requiresVideo ? "视频解锁" : "免费领取" }}</text>
            <text class="bottom-sub">{{ !item.hasNetdisk ? "暂无链接" : requiresVideo ? REWARD_MINUTES + " 分钟畅领" : typeLabel }}</text>
          </view>
          <view class="get-btn" :class="{ disabled: !item.hasNetdisk || busy }" @click="onGet">
            {{ busy ? "处理中…" : got ? "查看网盘链接" : requiresVideo ? "看广告领取" : "获取网盘链接" }}
          </view>
        </view>
      </view>

      <!-- 结果弹层 -->
      <view v-if="result && showingResult" class="mask" @click="showingResult = false">
        <view class="res-card" @click.stop>
          <view class="res-head">
            <text class="res-title">你的网盘链接</text>
            <text class="res-close" @click="showingResult = false">关闭</text>
          </view>
          <text class="res-type">{{ result.typeLabel }}</text>
          <text v-if="autoCopied" class="res-auto">已自动复制，打开{{ shortType }}粘贴即可</text>

          <view class="res-row">
            <text class="res-key">链接</text>
            <text class="res-val link" selectable>{{ result.url }}</text>
          </view>

          <view v-if="result.code" class="res-row">
            <text class="res-key">提取码</text>
            <text class="res-val code" selectable>{{ result.code }}</text>
          </view>

          <view class="res-actions">
            <view class="res-btn ghost" @click="copy(result.url, '链接已复制')">复制链接</view>
            <view v-if="result.code" class="res-btn ghost" @click="copy(result.code, '提取码已复制')">
              复制提取码
            </view>
          </view>
          <view class="res-actions">
            <view class="res-btn primary" @click="copyAll">复制全部</view>
            <!-- #ifdef MP-WEIXIN -->
            <button class="res-btn ghost" open-type="share">分享这份资料</button>
            <!-- #endif -->
          </view>

          <text class="res-tip">
            小程序不能直接跳转外部 App。复制后请打开{{ shortType }}粘贴，或把整段文字发给自己再点开。
          </text>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onLoad, onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";
import { COURSE_CACHE, fetchCourseDetail, unlockCourse } from "../../api/courses";
import {
  coverHeadline,
  coverStyle,
  formatViews,
  enabledFallbackCourses,
  NETDISK_LABEL,
  UNLOCK_LABEL,
  type CourseItem,
} from "../../config/courses.data";
import { useClientConfig } from "../../composables/useClientConfig";
import { useLinkReward, REWARD_MINUTES } from "../../composables/useLinkReward";
import { needsCourseAd } from "../../utils/featuredCourses";
import { decodeParam, reportFlow, SHARE_COVER } from "../../utils/miniappFlow";
import { resolveAssetUrl } from "../../utils/assetUrl";

const { getEffectiveApiBase, clientConfig } = useClientConfig();

const item = ref<CourseItem | null>(null);
/** 封面/推荐位图片加载失败：退回渐变底 + 标题，避免出现一块空白 */
const heroBroken = ref(false);
const missingImages = ref<Record<string, boolean>>({});
const loading = ref(true);
const busy = ref(false);
const got = ref(false);
const result = ref<{ typeLabel: string; url: string; code: string } | null>(null);
const autoCopied = ref(false);

const { needsAd, allowLink, preload } = useLinkReward("course", () => clientConfig.value.ads.weixinRewardUnitId);
const requiresVideo = computed(() => !!item.value && needsCourseAd(item.value.unlockType) && needsAd.value);
const showingResult = ref(false);

const unlockLabel = computed(() =>
  item.value ? UNLOCK_LABEL[item.value.unlockType] || "限时免费" : ""
);

const typeLabel = computed(() =>
  item.value ? NETDISK_LABEL[item.value.netdiskType] || "网盘" : ""
);

const shortType = computed(() => result.value?.typeLabel || typeLabel.value);

const paragraphs = computed(() => {
  const raw = item.value?.content || item.value?.desc || "";
  return raw
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
});

function readCache(id: string): CourseItem | null {
  try {
    const list = uni.getStorageSync(COURSE_CACHE);
    if (Array.isArray(list)) {
      const hit = list.find((x: any) => x && x.id === id);
      if (hit) return hit as CourseItem;
    }
  } catch {
    /* 忽略缓存异常 */
  }
  return enabledFallbackCourses().find((x) => x.id === id) || null;
}

function goBack() {
  // 合规整改：精品 tab 已从底部导航移除，兜底回首页（仍为有效 tab）。
  uni.navigateBack({ fail: () => uni.switchTab({ url: "/pages/index/index" }) });
}

/** 精品页缓存的全量列表（没有缓存时用内置兜底数据） */
function readList(): CourseItem[] {
  try {
    const list = uni.getStorageSync(COURSE_CACHE);
    if (Array.isArray(list) && list.length) return list as CourseItem[];
  } catch {
    /* 忽略缓存异常 */
  }
  return enabledFallbackCourses();
}

/** 同频道推荐：拉高人均浏览页数，也顺便多一次广告机会 */
const related = computed<CourseItem[]>(() => {
  const it = item.value;
  if (!it) return [];
  return readList()
    .filter((x) => x && x.id !== it.id && x.category === it.category && x.status !== 0)
    .slice(0, 3);
});

function openRelated(id: string) {
  if (!id) return;
  const url = `/pages/course/detail?id=${encodeURIComponent(id)}`;
  // 用 redirectTo 替换当前页，连着看几条也不会把页面栈顶满
  uni.redirectTo({
    url,
    fail: () => uni.navigateTo({ url }),
  });
}

/** 生成海报：带小程序码，用户存图后可发朋友圈（小程序自己不能直发朋友圈） */
function openPoster() {
  const it = item.value;
  if (!it) return;
  uni.navigateTo({ url: `/pages/poster/index?id=${encodeURIComponent(it.id)}` });
}

onLoad((query: any) => {
  let id = decodeParam(query?.id);
  if (query?.from === "course" || query?.from === "poster" || query?.scene) {
    reportFlow(query?.from === "course" ? "course" : "poster", "share_open");
  }
  // 小程序码扫进来的参数在 scene 里（形如 c_xxx），要解码后再用
  if (!id && query?.scene) {
    try {
      id = decodeURIComponent(String(query.scene)).replace(/^id=/, "").trim();
    } catch {
      id = String(query.scene).replace(/^id=/, "").trim();
    }
  }
  if (!id) {
    loading.value = false;
    return;
  }
  // 先用本地缓存秒渲染，再后台拉最新内容覆盖
  const cached = readCache(id);
  if (cached) item.value = cached;

  fetchCourseDetail(getEffectiveApiBase(), id).then((detail) => {
    if (detail) item.value = detail;
    if (item.value?.hasNetdisk && requiresVideo.value) preload();
    loading.value = false;
  });
});

onShareAppMessage(() => {
  const it = item.value;
  reportFlow("course", "share_intent");
  const cover = it?.coverUrl ? resolveAssetUrl(it.coverUrl) : "";
  const base = {
    title: it ? it.title : "盘搜精品 · 资料合集",
    path: it ? `/pages/course/detail?id=${encodeURIComponent(it.id)}&from=course` : "/pages/discover/index",
  };
  return { ...base, imageUrl: cover || SHARE_COVER };
});

onShareTimeline(() => {
  reportFlow("course", "share_intent");
  const it = item.value;
  return {
    title: it ? it.title : "盘搜精品 · 资料合集",
    query: it ? `id=${encodeURIComponent(it.id)}&from=course` : "",
    imageUrl: it?.coverUrl ? resolveAssetUrl(it.coverUrl) : SHARE_COVER,
  };
});

function copy(text: string, tip: string) {
  uni.setClipboardData({
    data: text,
    success: () => uni.showToast({ title: tip, icon: "none" }),
    fail: () => uni.showToast({ title: "复制失败，请长按选取", icon: "none" }),
  });
}

function buildClipText(r: { typeLabel: string; url: string; code: string }): string {
  const lines = [`【${r.typeLabel}】`, `链接：${r.url}`];
  if (r.code) lines.push(`提取码：${r.code}`);
  return lines.join("\n");
}

function copyAll() {
  const r = result.value;
  if (!r) return;
  copy(buildClipText(r), "已复制，去网盘粘贴打开");
}

/** 拿到链接立刻进剪贴板：用户的下一步本来就是去网盘粘贴，少点一次就少一次流失 */
function autoCopy(r: { typeLabel: string; url: string; code: string }) {
  uni.setClipboardData({
    data: buildClipText(r),
    success: () => {
      autoCopied.value = true;
      reportFlow("course", "copy_ok");
    },
  });
}

async function doUnlock() {
  const it = item.value;
  if (!it) return;
  const res = await unlockCourse(getEffectiveApiBase(), it.id);

  if (!res) {
    uni.showModal({
      title: "获取失败",
      content: "网络异常或链接暂不可用，请稍后再试。",
      showCancel: false,
      confirmText: "知道了",
    });
    return;
  }
  got.value = true;
  showingResult.value = true;
  reportFlow("course", "claim_ok");
  result.value = { typeLabel: res.typeLabel, url: res.url, code: res.code };
  autoCopy(result.value);
}

async function onGet() {
  const it = item.value;
  if (!it || busy.value) return;

  if (!it.hasNetdisk) {
    uni.showModal({
      title: "尚未提供链接",
      content: "这份资源还在整理中，稍后再来看看。",
      showCancel: false,
      confirmText: "知道了",
    });
    return;
  }

  // 本次会话已经领过，直接展示，不重复放广告
  if (got.value && result.value) {
    showingResult.value = true;
    return;
  }

  busy.value = true;
  try {
    if (requiresVideo.value && !(await allowLink())) return;
    await doUnlock();
  } finally {
    busy.value = false;
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6fa;
  padding-bottom: 0;
}

/* 加载 / 空态 */
.loading {
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}
.loading-text {
  font-size: 14px;
  color: #9ca3af;
}
.back-btn {
  padding: 9px 22px;
  border-radius: 20px;
  background: #ffffff;
  color: #4b5563;
  font-size: 13.5px;
}

/* 封面 */
.hero {
  position: relative;
  width: 100%;
  height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  overflow: hidden;
}
.hero-img {
  width: 100%;
  height: 100%;
}
.hero-headline {
  font-size: 26px;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.96);
  letter-spacing: 1px;
  text-align: center;
  padding: 0 32px;
  line-height: 1.35;
}
.hero-cat {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.75);
  padding: 3px 12px;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 10px;
}
.hero-badge {
  position: absolute;
  left: 14px;
  bottom: 14px;
  font-size: 11px;
  color: #ffffff;
  padding: 3px 9px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.32);
}
.hero-badge.u-free {
  background: #ff8a00;
}
.hero-badge.u-ad {
  background: #7c5cff;
}
.hero-badge.u-share {
  background: #12b7f5;
}
.hero-badge.u-vip {
  background: #ff5d8f;
}

/* 正文 */
.body {
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  margin-top: -14px;
  position: relative;
  padding: 18px 16px 4px;
}
.title {
  font-size: 19px;
  font-weight: 700;
  color: #111827;
  line-height: 1.45;
}
.meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.meta-cat {
  font-size: 11px;
  color: #ff5a3c;
  background: #fff1ee;
  padding: 3px 8px;
  border-radius: 4px;
}
.meta-text {
  font-size: 11.5px;
  color: #9ca3af;
}
.meta-dot {
  font-size: 11px;
  color: #d1d5db;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.tag {
  font-size: 11px;
  color: #6b7280;
  background: #f3f4f9;
  padding: 3px 8px;
  border-radius: 4px;
}
.lead {
  display: block;
  margin-top: 14px;
  padding: 12px;
  background: #fafbfd;
  border-left: 3px solid #ff5a3c;
  border-radius: 6px;
  font-size: 13.5px;
  color: #374151;
  line-height: 1.7;
}

/* 正文段落 */
.section {
  margin-top: 22px;
}
.section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.section-bar {
  width: 3px;
  height: 15px;
  border-radius: 2px;
  background: #ff5a3c;
}
.section-title {
  font-size: 15px;
  font-weight: 700;
  color: #111827;
}
.para {
  display: block;
  font-size: 14px;
  color: #4b5563;
  line-height: 1.85;
  margin-bottom: 12px;
  text-align: justify;
}
.para-head {
  color: #1f2937;
  font-weight: 700;
  margin-top: 16px;
  margin-bottom: 6px;
}

/* 说明 */
.notice {
  margin-top: 20px;
  padding: 14px;
  background: #f7f8fb;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.notice-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #6b7280;
  margin-bottom: 2px;
}
.notice-line {
  font-size: 11.5px;
  color: #9ca3af;
  line-height: 1.7;
}

/* 同频道推荐 */
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}
.rel-item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px;
  border-radius: 12px;
  background: #f8f9fc;
}
.rel-cover {
  width: 56px;
  height: 74px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.rel-img {
  width: 100%;
  height: 100%;
}
.rel-head {
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  padding: 0 4px;
  text-align: center;
  line-height: 1.3;
}
.rel-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rel-title {
  font-size: 13px;
  color: #1f2937;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.rel-meta {
  font-size: 11px;
  color: #9ca3af;
}

/* 底部 */
.bottom-hold {
  height: 88px;
}
.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: #ffffff;
  border-top: 1px solid #eef0f5;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  z-index: 30;
}
.bottom-inner {
  display: flex;
  align-items: center;
  gap: 12px;
}
.share-mini {
  margin: 0;
  padding: 0;
  width: 44px;
  height: 46px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  background: transparent;
  border: none;
  line-height: 1;
  flex-shrink: 0;
}
.share-mini::after {
  border: none;
}
.share-mini-ico {
  font-size: 15px;
  color: #6b7280;
}
.share-mini-txt {
  font-size: 9.5px;
  color: #9ca3af;
}
.bottom-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 68px;
}
.bottom-label {
  font-size: 15px;
  font-weight: 700;
  color: #ff3b30;
}
.bottom-sub {
  font-size: 10.5px;
  color: #9ca3af;
}
.get-btn {
  flex: 1;
  height: 46px;
  border-radius: 23px;
  background: linear-gradient(135deg, #ff7a45 0%, #ff3b30 100%);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 16px rgba(255, 59, 48, 0.28);
}
.get-btn.disabled {
  background: #e5e7eb;
  color: #9ca3af;
  box-shadow: none;
}

/* 蒙层通用 */
.mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  z-index: 99;
}

/* 结果卡片 */
.res-card {
  width: 100%;
  box-sizing: border-box;
  max-height: 85vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 16px;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.res-head {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}
.res-close {
  position: absolute;
  right: 0;
  color: #4b5563;
  font-size: 13px;
  line-height: 40px;
}
.res-title {
  font-size: 16px;
  font-weight: 700;
  color: #111827;
  text-align: center;
}
.res-type {
  font-size: 11.5px;
  color: #ff5a3c;
  text-align: center;
  margin-top: -4px;
}
.res-auto {
  font-size: 11.5px;
  color: #0f9d76;
  text-align: center;
  margin-top: -2px;
}
.res-row {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: #f7f8fb;
  border-radius: 8px;
  align-items: flex-start;
}
.res-key {
  font-size: 12px;
  color: #9ca3af;
  flex-shrink: 0;
  padding-top: 2px;
}
.res-val {
  flex: 1;
  font-size: 12.5px;
  color: #1f2937;
  word-break: break-all;
  line-height: 1.6;
}
.res-val.code {
  font-weight: 700;
  letter-spacing: 1px;
  color: #ff3b30;
}
.res-actions {
  display: flex;
  flex: none;
  gap: 10px;
}
.res-btn::after {
  border: none;
}
.res-btn {
  margin: 0;
  padding: 0;
  min-width: 0;
  flex: 1;
  height: 40px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}
.res-btn.ghost {
  background: #f3f4f9;
  color: #4b5563;
}
.res-btn.primary {
  background: linear-gradient(135deg, #ff7a45 0%, #ff3b30 100%);
  color: #ffffff;
  font-weight: 600;
  font-size: 13.5px;
}
.res-tip {
  font-size: 11px;
  color: #9ca3af;
  line-height: 1.7;
  text-align: center;
}
</style>
