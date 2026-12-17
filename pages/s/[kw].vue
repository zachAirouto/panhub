<template>
  <div class="landing">
    <nav class="landing-crumb" aria-label="面包屑">
      <a href="/">5i分享</a>
      <span class="landing-crumb__sep">/</span>
      <a href="/#hot">网盘搜索</a>
      <span class="landing-crumb__sep">/</span>
      <span class="landing-crumb__now">{{ kw }}</span>
    </nav>

    <header class="landing-hero">
      <h1 class="landing-title">
        <span class="landing-title__kw">{{ kw }}</span>
        <span class="landing-title__tail">网盘资源</span>
      </h1>
      <p class="landing-desc">
        「{{ kw }}」相关的网盘分享链接聚合：本次共找到
        <strong>{{ total }}</strong> 条结果，覆盖
        {{ platformText }}。点开即跳转对应网盘，提取码一并给出，无需注册本站。
      </p>
      <div class="landing-actions">
        <a class="landing-btn landing-btn--primary" :href="`/?q=${encodeURIComponent(kw)}`">
          在 5i分享 继续搜索「{{ kw }}」
        </a>
        <a class="landing-btn" href="/">返回首页</a>
      </div>
    </header>

    <section v-if="items.length" class="landing-list" aria-label="搜索结果">
      <div class="landing-list__head">
        <h2>搜索结果</h2>
        <span class="landing-list__count">{{ total }} 条</span>
        <button
          type="button"
          class="batch-toggle"
          :class="{ 'is-on': batch.selectionMode.value }"
          @click="batch.selectionMode.value ? batch.exit() : (batch.selectionMode.value = true)">
          {{ batch.selectionMode.value ? '退出批量' : '批量复制' }}
        </button>
      </div>
      <ul class="landing-items" :class="{ 'is-batching': batch.selectionMode.value }">
        <li v-for="(item, idx) in items" :key="item.url + idx" class="landing-item">
          <label v-if="batch.selectionMode.value" class="batch-pick" :class="{ 'is-picked': batch.isPicked(item.url) }">
            <input
              type="checkbox"
              :checked="batch.isPicked(item.url)"
              @change="batch.toggle({ key: item.url, title: item.title, url: item.url, code: item.password })">
            <span class="batch-pick__box" aria-hidden="true"></span>
          </label>
          <div class="landing-item__body">
            <a
              class="landing-item__link"
              :href="item.url"
              target="_blank"
              rel="nofollow noopener noreferrer">
              <span class="landing-item__title">{{ item.title }}</span>
            </a>
            <div class="landing-item__meta">
              <span class="landing-item__badge">{{ platformName(item.platform) }}</span>
              <span v-if="item.password" class="landing-item__pwd">
                提取码 {{ item.password }}
              </span>
              <span v-if="item.note" class="landing-item__note">{{ item.note }}</span>
            </div>
          </div>
        </li>
      </ul>
      <BatchCopyBar
        :visible="batch.selectionMode.value && batch.hasSelection.value"
        :count="batch.count.value"
        @selectall="batch.selectAll(batchEntries)"
        @clear="batch.clear()"
        @copy="onCopy"
        @exit="batch.exit()" />
    </section>

    <section v-else class="landing-empty">
      <h2>暂时没有匹配到「{{ kw }}」的分享链接</h2>
      <p>
        可以换个更短的关键词，或直接在首页搜索 —— 5i分享 会同时查询
        15 个资源来源，结果随到随出。
      </p>
      <div class="landing-actions">
        <a class="landing-btn landing-btn--primary" :href="`/?q=${encodeURIComponent(kw)}`">
          重新搜索
        </a>
      </div>
      <!-- 时刻②：无结果时，价值型软引导（求资源） -->
      <FollowNudge class="landing-nudge" variant="empty" />
    </section>

    <!-- 时刻④：结果页底部，关键词订阅提醒 -->
    <FollowNudge v-if="items.length" class="landing-bottom-nudge" variant="bottom" />

    <SeoChips :limit="18" />
  </div>
</template>

<script setup lang="ts">
import { PLATFORM_INFO } from "~/config/plugins";
import { useBatchSelection } from "~/composables/useBatchSelection";

const route = useRoute();
const config = useRuntimeConfig();
const siteUrl = ((config.public?.siteUrl as string) || "").replace(/\/$/, "");

const kw = computed(() => {
  const raw = String(route.params.kw || "");
  try {
    return decodeURIComponent(raw).trim().slice(0, 40);
  } catch {
    return raw.trim().slice(0, 40);
  }
});

if (!kw.value) {
  throw createError({ statusCode: 404, statusMessage: "关键词不能为空" });
}

interface LandingItem {
  title: string;
  platform: string;
  url: string;
  password: string;
  note: string;
  datetime: string;
  source: string;
}

const { data } = await useAsyncData(
  () => `seo-landing:${kw.value}`,
  () =>
    $fetch<{
      code: number;
      data: {
        kw: string;
        total: number;
        items: LandingItem[];
        platforms: Record<string, number>;
      };
    }>("/api/seo/landing", { query: { kw: kw.value } }),
  { watch: [kw] }
);

const items = computed(() => data.value?.data?.items || []);
const total = computed(() => data.value?.data?.total || items.value.length);

const toast = inject<(msg: string, type?: "info" | "success" | "error") => void>("showToast");
const batch = useBatchSelection();
const batchEntries = computed(() =>
  items.value.map((i) => ({ key: i.url, title: i.title, url: i.url, code: i.password || "" }))
);
async function onCopy() {
  try {
    const n = await batch.copySelected();
    toast?.(`已复制 ${n} 条资源的标题、链接与提取码`, "success");
  } catch {
    toast?.("复制失败，请检查浏览器剪贴板权限", "error");
  }
}
const platforms = computed(() => data.value?.data?.platforms || {});

const platformText = computed(() => {
  const names = Object.keys(platforms.value)
    .filter((p) => p !== "others")
    .slice(0, 4)
    .map((p) => platformName(p));
  return names.length ? names.join("、") : "夸克网盘、百度网盘、阿里云盘等";
});

function platformName(key: string) {
  // 上游插件对同一平台有不同叫法，这里统一成展示名
  const alias: Record<string, string> = {
    oneonefive: "115",
    "115pan": "115",
    ali: "aliyun",
    alipan: "aliyun",
    quarkpan: "quark",
  };
  const k = alias[key] || key;
  return (PLATFORM_INFO as Record<string, { name: string }>)[k]?.name || "其他网盘";
}

const description = computed(() =>
  total.value > 0
    ? `「${kw.value}」网盘资源聚合，共 ${total.value} 条分享链接，覆盖${platformText.value}，含提取码，可直接打开保存。`
    : `在 5i分享 搜索「${kw.value}」的网盘资源，聚合夸克网盘、百度网盘、阿里云盘等 15 个来源。`
);

const canonical = computed(
  () => `${siteUrl}/s/${encodeURIComponent(kw.value)}`
);

useSeoMeta({
  title: () => `${kw.value} 网盘资源下载`,
  description: () => description.value,
  ogTitle: () => `${kw.value} 网盘资源下载 · 5i分享`,
  ogDescription: () => description.value,
  ogType: "article",
  ogUrl: () => canonical.value,
  ogImage: `${siteUrl}/og.png`,
  twitterCard: "summary_large_image",
  twitterTitle: () => `${kw.value} 网盘资源下载`,
  twitterDescription: () => description.value,
  // 没有结果的长尾页不进索引，避免被判为低质页面
  robots: () => (total.value > 0 ? "index, follow" : "noindex, follow"),
});

useHead({
  link: [{ rel: "canonical", href: canonical.value }],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "5i分享", item: `${siteUrl}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: `${kw.value} 网盘资源`,
            item: canonical.value,
          },
        ],
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `${kw.value} 网盘资源`,
        numberOfItems: items.value.length,
        itemListElement: items.value.slice(0, 20).map((item, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: item.title,
          url: item.url,
        })),
      }),
    },
  ],
});
</script>

<style scoped>
.landing {
  width: min(920px, calc(100% - 32px));
  margin: 28px auto 56px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.landing-crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-tertiary);
  padding-left: 2px;
}

.landing-crumb a {
  color: var(--text-secondary);
  text-decoration: none;
}

.landing-crumb a:hover {
  color: var(--secondary);
}

.landing-crumb__now {
  color: var(--text-secondary);
}

.landing-hero {
  padding: 30px 32px;
  border-radius: var(--radius-xl);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-md);
  position: relative;
  overflow: hidden;
}

.landing-hero::after {
  content: "";
  position: absolute;
  right: -60px;
  top: -60px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(201, 169, 97, 0.22), transparent 62%);
  pointer-events: none;
}

.landing-title {
  margin: 0 0 12px;
  font-size: clamp(22px, 3.4vw, 32px);
  line-height: 1.28;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}

.landing-title__kw {
  color: var(--text-primary);
}

.landing-title__tail {
  color: var(--secondary);
  margin-left: 2px;
}

.landing-desc {
  margin: 0 0 20px;
  max-width: 62ch;
  font-size: 14.5px;
  line-height: 1.75;
  color: var(--text-secondary);
}

.landing-desc strong {
  color: var(--text-primary);
  font-weight: 600;
}

.landing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.landing-btn {
  display: inline-flex;
  align-items: center;
  padding: 9px 18px;
  border-radius: 999px;
  border: 1px solid var(--border-medium);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13.5px;
  text-decoration: none;
  transition: all var(--transition-fast);
}

.landing-btn:hover {
  color: var(--secondary);
  border-color: var(--secondary);
}

.landing-btn--primary {
  background: linear-gradient(135deg, #a9834b, #c9a961);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 10px 24px -14px rgba(169, 131, 75, 0.9);
}

.landing-btn--primary:hover {
  color: #fff;
  filter: brightness(1.05);
}

.landing-list {
  padding: 22px 24px 8px;
  border-radius: var(--radius-lg);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
  box-shadow: var(--shadow-sm);
}

.landing-list__head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 6px;
}

.landing-list__head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.landing-list__count {
  font-size: 12.5px;
  color: var(--text-tertiary);
}

.landing-items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.batch-toggle {
  margin-left: auto;
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-medium);
  background: transparent;
  color: var(--text-primary);
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.batch-toggle:hover { background: var(--bg-secondary); }
.batch-toggle.is-on { background: #242526; color: #f2dca7; border-color: #242526; }

.landing-items.is-batching .landing-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.batch-pick {
  position: relative;
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  margin-top: 16px;
  cursor: pointer;
  display: inline-flex;
}
.batch-pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  cursor: pointer;
}
.batch-pick__box {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: 1.5px solid var(--border-medium, #c9c9c9);
  background: var(--bg-primary, #fff);
  transition: background 0.15s, border-color 0.15s;
}
.batch-pick input:checked + .batch-pick__box {
  background: #b8860b;
  border-color: #b8860b;
  position: relative;
}
.batch-pick input:checked + .batch-pick__box::after {
  content: "";
  position: absolute;
  left: 6px;
  top: 2px;
  width: 5px;
  height: 10px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.landing-item__body { flex: 1 1 auto; min-width: 0; }

.landing-item {
  padding: 14px 0;
  border-bottom: 1px solid var(--border-light);
}

.landing-item:last-child {
  border-bottom: 0;
}

.landing-item__link {
  text-decoration: none;
}

.landing-item__title {
  font-size: 15px;
  line-height: 1.6;
  color: var(--text-primary);
  transition: color var(--transition-fast);
}

.landing-item__link:hover .landing-item__title {
  color: var(--secondary);
}

.landing-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--text-tertiary);
}

.landing-item__badge {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-light);
  background: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.landing-item__pwd {
  color: var(--secondary);
  font-variant-numeric: tabular-nums;
}

.landing-item__note {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 46ch;
}

.landing-empty {
  padding: 30px 32px;
  border-radius: var(--radius-lg);
  background: var(--bg-glass);
  border: 1px dashed var(--border-medium);
}

.landing-empty h2 {
  margin: 0 0 10px;
  font-size: 17px;
  color: var(--text-primary);
}

.landing-empty p {
  margin: 0 0 18px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-secondary);
}

.landing-nudge,
.landing-bottom-nudge {
  margin-top: 18px;
}

.landing-bottom-nudge {
  margin-top: 22px;
}

@media (max-width: 640px) {
  .landing {
    margin: 18px auto 40px;
  }
  .landing-hero {
    padding: 22px 18px;
  }
  .landing-list,
  .landing-empty {
    padding: 18px 16px 6px;
  }
}
</style>
