<template>
  <div class="layout" :class="{ 'layout--bare': isAdminPage }">
    <!-- 背景装饰 -->
    <div v-if="!isAdminPage" class="bg-decoration">
      <div class="blob blob-1"></div>
      <div class="blob blob-2"></div>
      <div class="blob blob-3"></div>
    </div>

    <!-- 顶部导航 -->
    <header v-if="!isAdminPage" class="header">
      <nav class="nav">
        <NuxtLink to="/" class="brand">
          <span class="brand-mark" aria-hidden="true">5i</span>
          <span class="brand-text">5i分享</span>
        </NuxtLink>
        <div class="site-sections" aria-label="站点栏目">
          <a href="/#disk-search">网盘搜索</a>
          <NuxtLink to="/channels/">精选频道</NuxtLink>
          <NuxtLink to="/guide/">使用指南</NuxtLink>
          <a href="/tvbox/">TvBox 电视</a>
          <NuxtLink to="/request/">求资源</NuxtLink>
        </div>
        <div class="nav-actions">
          <!-- GitHub 链接 -->
          <a
            href="https://github.com/zhoujianjian/panhub"
            target="_blank"
            rel="noopener noreferrer"
            class="btn-icon github-btn"
            aria-label="打开我的 GitHub"
            title="我的 GitHub">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
            </svg>
          </a>
          <!-- 设置按钮 -->
          <button class="btn-icon" type="button" @click="openSettings = true" aria-label="打开设置" title="设置">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
        </div>
      </nav>
    </header>

    <!-- 主内容区 -->
    <main class="main">
      <NuxtPage />
    </main>

    <!-- 页脚：公众号 + 站点信息 -->
    <footer v-if="!isAdminPage" class="site-footer">
      <div class="footer-inner">
        <div class="footer-left">
          <div class="footer-brand">
            <span class="footer-mark">5i</span>
            <span class="footer-name">5i分享</span>
          </div>
          <p class="footer-desc">
            聚合夸克、百度、阿里云盘、UC、115、迅雷等网盘资源，只做索引，不存储文件。
          </p>
          <div class="footer-links">
            <a href="https://github.com/zhoujianjian/panhub" target="_blank" rel="noopener noreferrer">GitHub</a>
            <span class="dot">·</span>
            <NuxtLink to="/guide/">使用指南</NuxtLink>
            <span class="dot">·</span>
            <a href="/admin/">资源库管理</a>
            <span class="dot">·</span>
            <a
              href="https://airouto.com/?utm_source=mctd&utm_medium=footer&utm_campaign=dev_tool"
              target="_blank"
              rel="noopener noreferrer nofollow"
              title="开发者工具：Airouto API 中转">Airouto API 中转</a>
          </div>
        </div>
        <div class="footer-qr">
          <div class="qr-text">
            <strong>微信搜「盘搜小能手」</strong>
            <span>小程序免登录直接搜 · 公众号推送新资源与失效补链</span>
            <span class="qr-hint">右下角扫码入口，随时可开</span>
          </div>
        </div>
      </div>
      <div class="footer-copy">
        <span>© {{ new Date().getFullYear() }} 5i分享 · 本站仅提供搜索结果聚合，不存储、不上传任何文件</span>
        <span class="copy-sep">·</span>
        <a
          class="footer-icp"
          href="https://beian.miit.gov.cn/"
          target="_blank"
          rel="noopener noreferrer nofollow"
        >粤ICP备2026034966号-1</a>
      </div>
    </footer>

    <!-- 设置抽屉 -->
    <ClientOnly>
      <SettingsDrawer
        v-model="settings"
        v-model:open="openSettings"
        :all-plugins="ALL_PLUGIN_NAMES"
        :all-tg-channels="allTgChannels"
        @save="saveSettings"
        @reset-default="resetToDefault" />
    </ClientOnly>

    <!-- 常驻扫码入口（全站悬浮，右下角） -->
    <QrFloating v-if="!isAdminPage" :key="route.path" />

    <!-- Toast 通知 -->
    <div v-if="toast.show" class="toast" :class="toast.type" role="status" aria-live="polite">
      {{ toast.message }}
    </div>

    <!-- 密码门（仅在用户发起搜索时弹出） -->
    <ClientOnly>
      <PasswordGate
        :show="showPasswordGate"
        :error="auth.error.value || ''"
        :submitting="unlockSubmitting"
        @unlock="onUnlock" />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { ALL_PLUGIN_NAMES } from "./config/plugins";
import channelsConfig from "~/config/channels.json";

const route = useRoute();
useHead({ link: [{ rel: "stylesheet", href: "/channel-shell-v1.css" }] });
/** 后台管理页使用独立布局：不渲染主站导航、背景装饰与页脚 */
const isAdminPage = computed(() => route.path.startsWith("/manage-"));

/**
 * 百度统计（访问量）：只在配置了站点 ID 时注入。
 * - 首次访问：脚本自动上报 1 次 PV
 * - SPA 内路由切换：脚本不会重复执行，需手动 push _trackPageview
 */
const runtimeConfig = useRuntimeConfig();
const tongjiId = String(runtimeConfig.public?.baiduTongjiId || "").trim();
if (tongjiId) {
  useHead({
    script: [{
      id: "baidu-tongji",
      innerHTML: `var _hmt = _hmt || [];
(function() {
  var hm = document.createElement("script");
  hm.src = "https://hm.baidu.com/hm.js?${tongjiId}";
  var s = document.getElementsByTagName("script")[0];
  s.parentNode.insertBefore(hm, s);
})();`,
    }],
  });
  // SPA 路由切换补报 PV；首屏由脚本自动上报，跳过 initial
  if (import.meta.client) {
    watch(() => route.fullPath, (path, old) => {
      if (old !== undefined && (window as any)._hmt) {
        (window as any)._hmt.push(["_trackPageview", path]);
      }
    });
  }
}

const { settings, loadSettings, saveSettings, resetToDefault } = useSettings();
const auth = useAuth();
const openSettings = ref(false);
const showPasswordGate = ref(false);
const unlockSubmitting = ref(false);
const pendingOnUnlock = ref<(() => void) | null>(null);

function requestUnlock(onSuccess?: () => void) {
  pendingOnUnlock.value = onSuccess ?? null;
  showPasswordGate.value = true;
}

async function onUnlock(password: string) {
  unlockSubmitting.value = true;
  const ok = await auth.unlock(password);
  unlockSubmitting.value = false;
  if (ok) {
    showPasswordGate.value = false;
    const cb = pendingOnUnlock.value;
    pendingOnUnlock.value = null;
    if (cb) {
      nextTick(() => cb());
    }
  }
}

provide("requestUnlock", requestUnlock);

// Toast 状态
const toast = ref({
  show: false,
  message: "",
  type: "info" as "info" | "success" | "error",
});

// 显示 Toast
function showToast(message: string, type: "info" | "success" | "error" = "info") {
  toast.value = { show: true, message, type };
  setTimeout(() => {
    toast.value.show = false;
  }, 3000);
}

// 所有可用的 TG 频道（用于设置面板）
const allTgChannels = computed(() => {
  const configChannels = (useRuntimeConfig().public as any)?.tgDefaultChannels;
  return Array.isArray(configChannels) && configChannels.length > 0
    ? configChannels
    : channelsConfig.defaultChannels;
});

// 监听设置保存事件，显示提示
watch(() => settings.value, (newVal, oldVal) => {
  if (oldVal && newVal && JSON.stringify(newVal) !== JSON.stringify(oldVal)) {
    showToast("设置已保存", "success");
  }
}, { deep: true });

onMounted(() => {
  loadSettings();
  auth.fetchStatus();
});

// 暴露给子组件使用
provide('showToast', showToast);
</script>

<style>
/* 全局样式重置和现代化设计系统 */
@import url("https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&family=Noto+Sans+SC:wght@400;500;700;900&family=Syne:wght@600;700;800&display=swap");

:root {
  /* 5i分享 · 墨黑 + 香槟金（高级低饱和） */
  --primary: #17171d;
  --primary-dark: #000000;
  --secondary: #a9834b;
  --accent: #c9a961;
  --success: #0f7a52;
  --warning: #b45309;
  --error: #b3261e;

  --bg-primary: #ffffff;
  --bg-secondary: #f6f4ef;
  --bg-glass: rgba(255, 255, 255, 0.84);

  --text-primary: #14141a;
  --text-secondary: #55555f;
  --text-tertiary: #9b9ba4;

  --border-light: #e9e5db;
  --border-medium: #d7d1c3;

  --shadow-sm: 0 1px 2px rgba(20, 20, 26, 0.05);
  --shadow-md: 0 2px 10px -3px rgba(20, 20, 26, 0.10);
  --shadow-lg: 0 14px 34px -16px rgba(20, 20, 26, 0.20);
  --shadow-xl: 0 26px 64px -28px rgba(20, 20, 26, 0.30);

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 24px;

  --transition-fast: 150ms ease;
  --transition-normal: 250ms ease;
  --transition-slow: 350ms ease;
}

/* 基础重置 */
* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
  font-family: "Manrope", "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  background: radial-gradient(circle at 10% -14%, #f2ead9 0%, transparent 46%),
    radial-gradient(circle at 92% 2%, #eaedf1 0%, transparent 38%),
    #f8f7f4;
  color: var(--text-primary);

  /* iOS Safari兼容性 */
  -webkit-text-size-adjust: 100%;
  -webkit-tap-highlight-color: transparent;
  -webkit-overflow-scrolling: touch;
}

/* 滚动条美化 */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: var(--border-medium);
  border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
  background: var(--text-tertiary);
}

/* 输入框基础样式 */
input[type="text"],
input[type="search"],
input[type="email"],
input[type="password"],
input[type="number"],
textarea,
select {
  -webkit-appearance: none;
  -webkit-border-radius: 0;
  border-radius: 0;
  -webkit-text-size-adjust: 100%;
  font-family: inherit;
}

/* 按钮基础样式 */
button {
  -webkit-appearance: none;
  -webkit-tap-highlight-color: transparent;
  font-family: inherit;
  cursor: pointer;
}

/* iOS Safari触摸区域优化 */
@media (max-width: 640px) {
  button,
  input,
  select,
  textarea {
    min-height: 44px;
    min-width: 44px;
  }
}

/* 动画定义 */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes slideInRight {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

@keyframes blobFloat {
  0%, 100% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(30px, -50px) scale(1.1); }
  66% { transform: translate(-20px, 20px) scale(0.9); }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>

<style scoped>
/* 主布局 */
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow-x: hidden;
}

/* 背景装饰 - 玻璃拟态效果 */
.bg-decoration {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: -1;
  overflow: hidden;
}

.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(48px);
  opacity: 0.28;
  animation: blobFloat 8s ease-in-out infinite;
}

.blob-1 {
  width: 400px;
  height: 400px;
  background: linear-gradient(135deg, #a9834b, #e2cba0);
  top: -100px;
  left: -100px;
  animation-delay: 0s;
}

.blob-2 {
  width: 300px;
  height: 300px;
  background: linear-gradient(135deg, #2b2c33, #6d7280);
  bottom: -50px;
  right: -50px;
  animation-delay: 2s;
}

.blob-3 {
  width: 250px;
  height: 250px;
  background: linear-gradient(135deg, #c9a961, #efe3cb);
  top: 50%;
  left: 70%;
  animation-delay: 4s;
}

/* 顶部导航 - 玻璃拟态 */
.header {
  background: var(--bg-glass);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.3);
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: var(--shadow-sm);
}

.nav {
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

/* 品牌标识 */
.site-sections { display:flex; align-items:center; gap:6px }
.site-sections a { color:var(--text-primary); padding:9px 11px; text-decoration:none; font-size:14px; font-weight:700; white-space:nowrap }
.site-sections a:hover,.site-sections a:focus-visible { text-decoration:underline }
.site-sections a[href^="/channels"] { background:#263f39; color:#fff; border-radius:6px }
@media(max-width:700px){
  .nav { flex-wrap:wrap; row-gap:3px!important }
  .site-sections { order:3; flex-basis:100%; justify-content:space-between }
  .site-sections a { text-align:center; flex:1; padding:7px 3px }
}
:global(#disk-search) { scroll-margin-top:130px }

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  color: var(--text-primary);
  font-weight: 700;
  font-size: 20px;
  transition: transform var(--transition-fast);
}

.brand:hover {
  transform: scale(1.05);
}

.brand-mark {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: linear-gradient(150deg, #22222a 0%, #0a0a0e 100%);
  color: #d8b981;
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: -0.02em;
  box-shadow: 0 6px 14px -8px rgba(20, 20, 26, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.brand-text {
  color: var(--text-primary);
  font-weight: 800;
  letter-spacing: 0.01em;
}

/* 导航操作区 */
.nav-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 图标按钮 */
.btn-icon {
  width: 40px;
  height: 40px;
  border: none;
  background: rgba(255, 255, 255, 0.5);
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  transition: background-color var(--transition-fast), color var(--transition-fast),
    transform var(--transition-fast), box-shadow var(--transition-fast);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.btn-icon:hover {
  background: rgba(255, 255, 255, 0.8);
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.btn-icon:active {
  transform: translateY(0);
}

.btn-icon svg {
  stroke: currentColor;
}

/* GitHub 按钮特殊样式 */
.github-btn {
  color: var(--text-secondary);
}

.github-btn:hover {
  color: var(--primary);
  background: rgba(255, 255, 255, 0.8);
}

.github-btn svg {
  stroke: none;
  fill: currentColor;
}

/* 主内容区 */
.main {
  flex: 1;
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px;
  animation: fadeIn 0.5s ease;
}

/* 后台管理页：整页交给页面自己排版，去掉主站容器的宽度和内边距限制 */
.layout--bare {
  background: #f5f6fa;
}
.layout--bare .main {
  max-width: none;
  margin: 0;
  padding: 0;
  animation: none;
}

/* Toast 通知 */
.toast {
  position: fixed;
  top: 80px;
  right: 24px;
  padding: 12px 20px;
  border-radius: var(--radius-md);
  background: var(--bg-primary);
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--border-light);
  font-weight: 500;
  z-index: 1000;
  animation: slideInRight 0.3s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.toast::before {
  content: "";
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}

.toast.info {
  color: var(--primary);
  border-left: 4px solid var(--primary);
}

.toast.success {
  color: var(--success);
  border-left: 4px solid var(--success);
}

.toast.error {
  color: var(--error);
  border-left: 4px solid var(--error);
}

/* 页脚 */
.site-footer {
  margin-top: 56px;
  background: linear-gradient(160deg, #1a1a20 0%, #0a0a0e 100%);
  color: #d5d5dd;
}

.footer-inner {
  max-width: 1100px;
  margin: 0 auto;
  padding: 44px 24px 24px;
  display: flex;
  gap: 32px;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
}

.footer-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.footer-mark {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(150deg, #f0dcb8, #b08a4f);
  color: #17130b;
  font-family: "Manrope", sans-serif;
  font-size: 13px;
  font-weight: 800;
}

.footer-name {
  font-size: 18px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: 0.02em;
}

.footer-desc {
  max-width: 430px;
  margin: 0 0 14px;
  font-size: 13.5px;
  line-height: 1.8;
  color: #9a9aa6;
}

.footer-links {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.footer-links a {
  color: #c9a961;
  text-decoration: none;
  transition: color var(--transition-fast);
}

.footer-links a:hover {
  color: #efdcb6;
}

.footer-links .dot {
  color: #4a4a54;
}

.footer-qr {
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: 300px;
}

.qr-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qr-hint {
  color: #c9a462 !important;
  font-size: 11.5px !important;
  letter-spacing: 0.02em;
}

.qr-text strong {
  color: #f2e8d6;
  font-size: 14px;
  letter-spacing: 0.02em;
}

.qr-text span {
  color: #8e8e9a;
  font-size: 12px;
  line-height: 1.6;
}

.footer-copy {
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px 24px 28px;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  color: #6f6f7c;
  font-size: 12px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.copy-sep {
  color: #3c3c46;
}

.footer-icp {
  color: #8a8a96;
  text-decoration: none;
  transition: color var(--transition-fast);
}

.footer-icp:hover {
  color: #c9a961;
}

/* 移动端优化 */
@media (max-width: 640px) {
  .nav {
    padding: 12px 16px;
  }

  .main {
    padding: 16px;
  }

  .brand {
    font-size: 18px;
  }

  .btn-icon {
    width: 36px;
    height: 36px;
  }

  .toast {
    right: 16px;
    left: 16px;
    top: 70px;
  }

  .blob {
    filter: blur(40px);
  }

  .site-footer {
    margin-top: 36px;
  }

  .footer-inner {
    padding: 32px 18px 18px;
    flex-direction: column;
    gap: 22px;
  }

  .footer-qr img {
    width: 92px;
    height: 92px;
  }

  .footer-copy {
    padding: 14px 18px 22px;
  }
}

/* 深色模式 - Obsidian Tide 主题 */
@media (prefers-color-scheme: dark) {
  :root {
    --bg-primary: #0c0c0f;
    --bg-secondary: #14141a;
    --bg-glass: rgba(12, 12, 15, 0.82);
    --text-primary: #f2f2f5;
    --text-secondary: #a9a9b4;
    --text-tertiary: #78788a;
    --border-light: #232329;
    --border-medium: #33333c;
    --primary: #d8b981;
    --primary-dark: #e8d3a9;
    --secondary: #b08a4f;
    --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.4);
    --shadow-md: 0 4px 8px -2px rgba(0, 0, 0, 0.5);
    --shadow-lg: 0 14px 34px -16px rgba(0, 0, 0, 0.6);
    --shadow-xl: 0 26px 64px -28px rgba(0, 0, 0, 0.7);
  }

  body {
    background:
      radial-gradient(ellipse at 10% 0%, rgba(176, 138, 79, 0.14) 0%, transparent 50%),
      radial-gradient(ellipse at 88% 4%, rgba(120, 130, 150, 0.10) 0%, transparent 42%),
      #08080a;
  }

  .blob {
    opacity: 0.12;
  }

  .blob-1 {
    background: linear-gradient(135deg, #8a6a37, #d8b981);
  }

  .blob-2 {
    background: linear-gradient(135deg, #24252b, #5a5f6b);
  }

  .blob-3 {
    background: linear-gradient(135deg, #a9834b, #e2cba0);
  }

  .header {
    background: rgba(12, 12, 15, 0.78);
    border-bottom: 1px solid var(--border-light);
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.3);
  }

  .brand-mark {
    background: linear-gradient(150deg, #f0dcb8 0%, #c9a961 100%);
    color: #17130b;
    box-shadow: 0 6px 16px -8px rgba(216, 185, 129, 0.6);
  }

  .btn-icon {
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--border-light);
    color: var(--text-secondary);
  }

  .btn-icon:hover {
    background: rgba(255, 255, 255, 0.1);
    border-color: var(--border-medium);
    color: var(--text-primary);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  }

  .github-btn {
    color: var(--text-tertiary);
  }

  .github-btn:hover {
    color: var(--text-primary);
  }

  .toast {
    background: var(--bg-secondary);
    border-color: var(--border-light);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  }

  .toast.info {
    color: var(--primary);
    border-left-color: var(--primary);
  }

  .toast.success {
    color: #34d399;
    border-left-color: #34d399;
  }

  .toast.error {
    color: #f87171;
    border-left-color: #f87171;
  }

  ::-webkit-scrollbar-thumb {
    background: var(--border-medium);
  }

  ::-webkit-scrollbar-thumb:hover {
    background: var(--text-tertiary);
  }
}

/* 高对比度模式支持 */
@media (prefers-contrast: high) {
  .btn-icon {
    border-width: 2px;
  }

  .brand-text {
    -webkit-text-fill-color: var(--text-primary);
    color: var(--text-primary);
  }
}

/* 减少动画模式支持 */
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }

  .blob {
    animation: none;
  }
}
</style>
