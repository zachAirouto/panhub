<template>
  <view class="container">
    <view class="card hero">
      <text class="hero-title">资源清单</text>
      <text class="hero-sub">
        共 {{ stats.total }} 条；检索时优先展示。清单由管理员统一维护，无需在此更新。
      </text>
    </view>

    <view class="card stat-card">
      <view class="stat-cell">
        <text class="stat-num">{{ stats.total }}</text>
        <text class="stat-label">总条数</text>
      </view>
      <view class="stat-cell">
        <text class="stat-num">{{ stats.displayable }}</text>
        <text class="stat-label">当前展示</text>
      </view>
      <view class="stat-cell">
        <text class="stat-num">{{ stats.hidden }}</text>
        <text class="stat-label">安全模式隐藏</text>
      </view>
    </view>

    <view class="card meta-card">
      <text class="meta-line">清单来源：管理员维护 · 当前版本 v{{ remoteMeta.version || 0 }}</text>
    </view>

    <view class="card">
      <view class="row-between">
        <view class="flex-main">
          <text class="section-title">安全模式</text>
          <text class="section-desc">默认不主动展示影视、音乐、写真等高风险标题，降低小程序审核风险。关闭后全量展示。</text>
        </view>
        <switch :checked="safeMode" color="#10b981" @change="onSafeChange" />
      </view>
      <text class="hint">注：此开关只作用于精选清单，接口返回的搜索结果一条都不会被删。</text>
    </view>

    <view class="card">
      <text class="section-title">精选链接</text>
      <text v-if="needsAd && preview.length" class="section-desc">看完一次广告，{{ REWARD_MINUTES }} 分钟内可连续复制清单链接</text>
      <view v-for="it in preview" :key="it.url" class="res-row">
        <text class="res-tag">{{ (it.tags && it.tags[0]) || "精选" }}</text>
        <text class="res-title">{{ it.title }}</text>
        <button class="copy-link" :disabled="!!copyingKey" @click="copyItem(it.url)">
          {{ copyingKey === it.url ? "处理中…" : copiedKey === it.url ? "已复制" : needsAd ? "看广告复制" : "复制链接" }}
        </button>
      </view>
      <text v-if="preview.length === 0" class="empty">清单暂时为空</text>
    </view>

    <view class="footer-note">
      资源清单由管理员统一维护，更新后小程序下次启动自动生效。小程序无法自动读取网盘账号内的文件。
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useClientConfig } from "../../../composables/useClientConfig";
import { REWARD_MINUTES, useLinkCopy } from "../../../composables/useLinkReward";
import { SHARE_COVER } from "../../../utils/miniappFlow";
import { onShareAppMessage, onShareTimeline, onShow } from "@dcloudio/uni-app";
import {
  getDisplayableMyResources,
  getMyResourceStats,
  getRemoteMeta,
  getSafeMode,
  setSafeMode,
} from "../../../utils/myResources";

type ResourceRow = ReturnType<typeof getDisplayableMyResources>[number];

const { clientConfig } = useClientConfig();
const { needsAd, preload, copyItem, copiedKey, copyingKey } = useLinkCopy(
  "resources", () => clientConfig.value.ads.weixinRewardUnitId
);
const stats = ref(getMyResourceStats());
const safeMode = ref(getSafeMode());
const preview = ref<ResourceRow[]>([]);
const remoteMeta = ref(getRemoteMeta());

function refresh() {
  stats.value = getMyResourceStats();
  safeMode.value = getSafeMode();
  remoteMeta.value = getRemoteMeta();
  preview.value = getDisplayableMyResources().slice(0, 8);
  if (preview.value.length) preload();
}

onShow(refresh);

function onSafeChange(e: any) {
  setSafeMode(!!e?.detail?.value);
  refresh();
}

onShareAppMessage(() => ({
  title: "精选资料清单 · 盘搜",
  imageUrl: SHARE_COVER,
  path: "/pages/mine/resources/index",
}));
onShareTimeline(() => ({
  title: "精选资料清单 · 盘搜",
  imageUrl: SHARE_COVER,
}));
</script>

<style scoped lang="scss">
.hero {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  background: linear-gradient(180deg, #fffbeb 0%, #ffffff 72%);
}

.hero-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.hero-sub {
  font-size: 22rpx;
  color: #8b93a1;
  line-height: 1.6;
}

.card + .card {
  margin-top: 18rpx;
}

.stat-card {
  display: flex;
}

.meta-card {
  padding: 18rpx 22rpx;
}

.meta-line {
  font-size: 21rpx;
  color: #9ca3af;
}

.stat-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.stat-num {
  font-size: 38rpx;
  font-weight: 700;
  color: #b45309;
}

.stat-label {
  font-size: 21rpx;
  color: #9ca3af;
}

.row-between {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.flex-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.section-title {
  display: block;
  font-size: 27rpx;
  font-weight: 600;
  color: #111827;
}

.section-desc {
  display: block;
  margin-top: 10rpx;
  font-size: 22rpx;
  color: #8b93a1;
  line-height: 1.6;
}

.hint {
  display: block;
  margin-top: 16rpx;
  font-size: 20rpx;
  color: #b0b5bd;
  line-height: 1.5;
}

.input {
  margin-top: 18rpx;
  width: 100%;
  min-height: 180rpx;
  padding: 20rpx;
  box-sizing: border-box;
  border-radius: 18rpx;
  background: #f4f5f8;
  font-size: 24rpx;
  color: #111827;
  line-height: 1.6;
}

.btn-row {
  margin-top: 18rpx;
  display: flex;
  gap: 16rpx;
}

.btn {
  flex: 1;
  height: 76rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  font-size: 25rpx;
  font-weight: 500;
}

.btn.primary {
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
  box-shadow: 0 4rpx 10rpx rgba(16, 185, 129, 0.2);
}

.btn.ghost {
  background: rgba(37, 99, 235, 0.08);
  color: #2563eb;
}

.btn.ghost.warn {
  background: rgba(180, 83, 9, 0.08);
  color: #b45309;
}

.msg {
  display: block;
  margin-top: 18rpx;
  font-size: 22rpx;
  color: #059669;
  line-height: 1.5;
}

.res-row {
  margin-top: 16rpx;
  padding: 16rpx 18rpx;
  border-radius: 14rpx;
  background: #f7f8fa;
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.res-tag {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
  font-size: 20rpx;
  max-width: 20%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.copy-link {
  flex: none;
  margin: 0;
  padding: 0 10px;
  line-height: 40px;
  background: #087c58;
  color: white;
  font-size: 13px;
}
.res-title {
  flex: 1;
  min-width: 0;
  font-size: 23rpx;
  color: #374151;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: #9ca3af;
}

.footer-note {
  margin: 28rpx 8rpx 40rpx;
  font-size: 21rpx;
  color: #b0b5bd;
  text-align: center;
  line-height: 1.6;
}
</style>
