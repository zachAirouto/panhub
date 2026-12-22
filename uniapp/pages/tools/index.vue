<template>
  <view class="container">
    <!-- 合规整改（2026-12-22）：工具箱整体下架，待平台审核通过后再恢复 -->
    <view v-if="TOOLS_OFFLINE" class="offline-state">
      <text class="offline-title">功能调整中</text>
      <text class="offline-desc">该页面正在升级，暂时无法访问，敬请期待</text>
    </view>
    <block v-else>
    <view class="card hero">
      <text class="hero-title">工具箱</text>
      <text class="hero-sub">全部在本机完成，不采集、不上传，也不用手动登录。</text>
    </view>

    <!-- 主推：视频解析 -->
    <view v-if="showParseTool" class="feature" @click="open(parseTool)">
      <view class="feature-body">
        <view class="feature-icon">▶</view>
        <view class="feature-text">
          <text class="feature-name">视频解析</text>
          <text class="feature-desc">粘贴分享链接，自动识别平台取直链</text>
        </view>
        <text class="feature-go">去解析 ›</text>
      </view>
      <text class="feature-note">首次使用若提示需要授权，按页面指引粘贴令牌即可</text>
    </view>

    <view class="section-title">效率工具</view>
    <view class="grid">
      <view v-for="tool in utilTools" :key="tool.key" class="tool card" @click="open(tool)">
        <view class="tool-icon" :style="{ background: tool.bg, color: tool.fg }">
          {{ tool.badge }}
        </view>
        <view class="tool-text">
          <text class="tool-name">{{ tool.name }}</text>
          <text class="tool-desc">{{ tool.desc }}</text>
        </view>
      </view>
    </view>

    <view class="section-title">搜索与内容</view>
    <view class="grid">
      <view v-for="tool in contentTools" :key="tool.key" class="tool card" @click="open(tool)">
        <view class="tool-icon" :style="{ background: tool.bg, color: tool.fg }">
          {{ tool.badge }}
        </view>
        <view class="tool-text">
          <text class="tool-name">{{ tool.name }}</text>
          <text class="tool-desc">{{ tool.desc }}</text>
        </view>
      </view>
    </view>
    </block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { onShareAppMessage, onShareTimeline } from "@dcloudio/uni-app";

// 合规整改（2026-12-22）：工具箱整体下架，待平台审核通过后再恢复。
// 恢复方式：把下面的 true 改为 false，重新打包上传即可。
const TOOLS_OFFLINE = true;

interface ToolItem {
  key: string;
  name: string;
  desc: string;
  badge: string;
  bg: string;
  fg: string;
  action: "tab" | "navigate";
  url: string;
}

const utilTools: ToolItem[] = [
  {
    key: "qrcode",
    name: "二维码",
    desc: "生成与识别",
    badge: "码",
    bg: "rgba(22, 163, 74, 0.10)",
    fg: "#16a34a",
    action: "navigate",
    url: "/pages/tool/qrcode/index",
  },
  {
    key: "text",
    name: "文本工具",
    desc: "字数与批量整理",
    badge: "文",
    bg: "rgba(2, 132, 199, 0.10)",
    fg: "#0284c7",
    action: "navigate",
    url: "/pages/tool/text/index",
  },
  {
    key: "codec",
    name: "编码转换",
    desc: "Base64 / 时间戳",
    badge: "转",
    bg: "rgba(234, 88, 12, 0.10)",
    fg: "#ea580c",
    action: "navigate",
    url: "/pages/tool/codec/index",
  },
];

const parseTool: ToolItem = {
  key: "parse",
  name: "视频解析",
  desc: "粘贴分享链接取直链",
  badge: "析",
  bg: "rgba(124, 58, 237, 0.10)",
  fg: "#7c3aed",
  action: "navigate",
  url: "/pages/tool/parse/index",
};

/** 合规整改（2026-12-21）：视频解析主推临时下架，待平台审核通过后再恢复（改为 true） */
const showParseTool = ref(false);
const contentTools = computed<ToolItem[]>(() => [
  {
    key: "search",
    name: "资料检索",
    desc: "多源聚合搜索",
    badge: "搜",
    bg: "rgba(37, 99, 235, 0.10)",
    fg: "#2563eb",
    action: "tab",
    url: "/pages/index/index",
  },
]);

function open(tool: ToolItem) {
  if (tool.action === "tab") {
    uni.switchTab({ url: tool.url });
    return;
  }
  uni.navigateTo({ url: tool.url });
}

onShareAppMessage(() => ({
  title: "盘搜",
  path: "/pages/index/index",
}));
onShareTimeline(() => ({ title: "盘搜" }));
</script>

<style scoped lang="scss">
/* 合规整改：工具箱临时下架提示态 */
.offline-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 70vh;
  padding: 40px 32px;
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

.hero {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  background: linear-gradient(180deg, #eff4ff 0%, #ffffff 70%);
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

.section-title {
  margin: 32rpx 6rpx 16rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: #111827;
}

/* 主推工具：短视频解析 */
.feature {
  margin-top: 20rpx;
  padding: 26rpx 24rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #1b1b23 0%, #3a3226 100%);
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.feature-body {
  display: flex;
  align-items: center;
  gap: 18rpx;
}
.feature-icon {
  flex-shrink: 0;
  width: 76rpx;
  height: 76rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  color: #e8cf9a;
  background: rgba(201, 169, 97, 0.18);
}
.feature-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.feature-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #ffffff;
}
.feature-desc {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.6);
}
.feature-go {
  font-size: 22rpx;
  color: #e8cf9a;
  white-space: nowrap;
}
.feature-note {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.38);
  line-height: 1.5;
}

.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}

.tool {
  width: calc((100% - 16rpx) / 2);
  box-sizing: border-box;
  padding: 24rpx 22rpx;
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.tool-icon {
  flex-shrink: 0;
  width: 76rpx;
  height: 76rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
  font-weight: 600;
}

.tool-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.tool-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #111827;
}

.tool-desc {
  font-size: 21rpx;
  color: #9ca3af;
}




</style>
