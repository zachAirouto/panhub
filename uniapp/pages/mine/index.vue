<template>
  <view class="page">
    <!-- 合规整改（2026-12-21）：「我的」页临时下架，待平台审核通过后再恢复 -->
    <view v-if="MINE_OFFLINE" class="offline-state">
      <text class="offline-icon">👤</text>
      <text class="offline-title">功能调整中</text>
      <text class="offline-desc">该页面正在升级，暂时无法访问，敬请期待</text>
    </view>
    <block v-else>
    <!-- 顶部：我的资料库 -->
    <view class="hero">
      <view class="hero-glow"></view>

      <view class="hero-top">
        <view class="hero-id">
          <view class="avatar"><text class="avatar-text">盘</text></view>
          <view class="hero-copy">
            <text class="hero-title">我的资料库</text>
            <text class="hero-sub">记录只存本机，不上传、不登录</text>
          </view>
        </view>
        <button class="share-btn" open-type="share" hover-class="none">
          <text class="share-ico">↗</text>
          <text class="share-txt">分享</text>
        </button>
      </view>

      <view class="hero-stats">
        <view class="hero-stat">
          <text class="stat-num">{{ history.length }}</text>
          <text class="stat-name">条搜索记录</text>
        </view>
        <view class="stat-line"></view>
        <view class="hero-stat">
          <text class="stat-num">{{ courseCount }}</text>
          <text class="stat-name">份精选资源</text>
        </view>
        <view class="stat-line"></view>
        <view class="hero-stat">
          <text class="stat-num">免费</text>
          <text class="stat-name">全部资源</text>
        </view>
      </view>
    </view>

    <!-- 常用功能 -->
    <view class="panel">
      <view class="grid">
        <view class="grid-item" @click="goDiscover">
          <text class="grid-ico">◆</text>
          <text class="grid-title">精品资源库</text>
          <text class="grid-desc">副业 / 技能 / 资料</text>
        </view>
        <view class="grid-item" @click="goResources">
          <text class="grid-ico">★</text>
          <text class="grid-title">资源清单</text>
          <text class="grid-desc">优先展示的内容</text>
        </view>
      </view>
    </view>

    <!-- 搜索历史 -->
    <view class="card">
      <view class="row-between">
        <text class="section-title">最近搜索</text>
        <text v-if="history.length > 0" class="section-action" @click="clearHistory">清空</text>
      </view>
      <view v-if="history.length === 0" class="empty">
        <text class="empty-text">还没有搜索记录，去首页搜一个试试</text>
      </view>
      <view v-else class="chips">
        <view v-for="term in history" :key="term" class="chip" @click="searchTerm(term)">
          {{ term }}
        </view>
      </view>
    </view>

    <!-- 分享引导 -->
    <view class="card share-card" @click="noop">
      <view class="share-card-copy">
        <text class="share-card-title">把盘搜发给需要的人</text>
        <text class="share-card-desc">同学、同事找资料时，比你重新讲一遍快</text>
      </view>
      <button class="share-card-btn" open-type="share" hover-class="none">去分享</button>
    </view>

    <!-- 说明与反馈 -->
    <view class="card about">
      <text class="about-title">关于盘搜</text>
      <text class="about-text">
        只检索互联网上已公开的分享信息，不存储、不转存、不传播任何文件。
        索引内容的权利归属由原发布者持有，请自行核实后再使用。
      </text>

      <view class="about-link" @click="feedback">
        <text class="about-link-text">侵权与失效反馈</text>
        <text class="about-link-arrow">›</text>
      </view>

      <text class="about-version">版本 1.0.0 · 粤ICP备2026034966号-1</text>
    </view>

    <view class="footer-space"></view>
    </block>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { onShow, onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";
import { loadCatalog } from "../../api/courses";
import { reportFlow, searchShare, SHARE_COVER } from "../../utils/miniappFlow";
import { useClientConfig } from "../../composables/useClientConfig";
import { getJson, setJson, setString, STORAGE_KEYS } from "../../utils/storage";

// 合规整改（2026-12-21）：「我的」页临时下架，待平台审核通过后再恢复。
// 恢复方式：把下面的 true 改为 false，重新打包上传即可；数据与逻辑均保留。
const MINE_OFFLINE = true;

const { getEffectiveApiBase } = useClientConfig();

const history = ref<string[]>([]);
const courseCount = ref(0);

function loadHistory() {
  const list = getJson<string[]>(STORAGE_KEYS.history, []);
  history.value = Array.isArray(list) ? list.slice(0, 20) : [];
}

async function loadCourseCount() {
  try {
    const res = await loadCatalog(getEffectiveApiBase());
    courseCount.value = res.items.length;
  } catch {
    /* 接口失败不影响本页其它内容 */
  }
}

function clearHistory() {
  setJson(STORAGE_KEYS.history, []);
  history.value = [];
  uni.showToast({ title: "已清空", icon: "none" });
}

function searchTerm(term: string) {
  setString(STORAGE_KEYS.pendingSearchTerm, term);
  uni.switchTab({ url: "/pages/index/index" });
}

function goDiscover() {
  // 合规整改：精品 tab 已从底部导航移除，兜底回首页。
  uni.switchTab({ url: "/pages/index/index" });
}

function goResources() {
  uni.navigateTo({ url: "/pages/mine/resources/index" });
}

function feedback() {
  uni.showModal({
    title: "侵权与失效反馈",
    content:
      "如认为某条索引侵犯了你的权利，或链接已失效，请点右上角「···」→「反馈与投诉」提交，我们会尽快处理。",
    showCancel: false,
    confirmText: "知道了",
  });
}

function noop() {
  /* 容器本身不跳转，真正触发分享的是里面的 button */
}

onShow(() => {
  loadHistory();
  loadCourseCount();
});

onShareAppMessage(() => {
  reportFlow("home", "share_intent");
  const { title, path } = searchShare("");
  return { title, path, imageUrl: SHARE_COVER };
});

onShareTimeline(() => ({
  title: "盘搜 · 搜资料，逛精品",
  imageUrl: SHARE_COVER,
}));
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f5f8;
  padding-bottom: 24px;
}

/* 合规整改：「我的」页临时下架提示态 */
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
  padding: 22px 18px 40px;
  background: linear-gradient(150deg, #1b1b23 0%, #2b2b35 58%, #3a3226 100%);
  overflow: hidden;
}
.hero-glow {
  position: absolute;
  right: -50px;
  top: -70px;
  width: 200px;
  height: 200px;
  border-radius: 100px;
  background: radial-gradient(circle, rgba(201, 169, 97, 0.4) 0%, rgba(201, 169, 97, 0) 70%);
}
.hero-top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.hero-id {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.avatar {
  width: 46px;
  height: 46px;
  border-radius: 23px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(201, 169, 97, 0.16);
  border: 1px solid rgba(201, 169, 97, 0.5);
  flex-shrink: 0;
}
.avatar-text {
  font-size: 19px;
  font-weight: 700;
  color: #e6d6ae;
}
.hero-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.hero-title {
  font-size: 18px;
  font-weight: 700;
  color: #f6efe0;
  letter-spacing: 0.6px;
}
.hero-sub {
  font-size: 11px;
  color: rgba(246, 239, 224, 0.55);
  letter-spacing: 0.3px;
}
.share-btn {
  margin: 0;
  padding: 0;
  width: 64px;
  height: 28px;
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
  margin-top: 18px;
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

/* ===== 浮动面板 ===== */
.panel {
  position: relative;
  margin: -28px 12px 0;
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 10px 26px rgba(24, 24, 32, 0.09);
  overflow: hidden;
}
.grid {
  display: flex;
  flex-wrap: wrap;
}
.grid-item {
  width: 50%;
  box-sizing: border-box;
  padding: 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.grid-item:nth-child(odd) {
  border-right: 1px solid #f0f0f4;
}
.grid-ico {
  font-size: 14px;
  color: #c9a961;
  margin-bottom: 2px;
}
.grid-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}
.grid-desc {
  font-size: 10.5px;
  color: #9ca3af;
}

/* ===== 通用卡片 ===== */
.card {
  margin: 12px 12px 0;
  padding: 15px 14px;
  background: #ffffff;
  border-radius: 14px;
}
.row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}
.section-action {
  font-size: 11.5px;
  color: #9ca3af;
}
.empty {
  padding: 14px 0 4px;
}
.empty-text {
  font-size: 12px;
  color: #9ca3af;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.chip {
  padding: 6px 12px;
  border-radius: 14px;
  background: #f4f5f8;
  font-size: 12px;
  color: #4b5563;
}

/* ===== 分享引导 ===== */
.share-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.share-card-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.share-card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}
.share-card-desc {
  font-size: 10.5px;
  color: #9ca3af;
}
.share-card-btn {
  margin: 0;
  padding: 0 16px;
  height: 30px;
  line-height: 30px;
  font-size: 12px;
  border-radius: 15px;
  background: #1b1b23;
  color: #e6d6ae;
  flex-shrink: 0;
}
.share-card-btn::after {
  border: none;
}

/* ===== 关于 ===== */
.about {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.about-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}
.about-text {
  font-size: 11.5px;
  color: #9ca3af;
  line-height: 1.75;
}
.about-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 0 7px;
  border-top: 1px solid #f0f0f4;
}
.about-link-text {
  font-size: 12px;
  color: #4b5563;
}
.about-link-arrow {
  font-size: 14px;
  color: #c4c4cc;
}
.about-version {
  font-size: 10px;
  color: #b6b6be;
}

.footer-space {
  height: 8px;
}
</style>
