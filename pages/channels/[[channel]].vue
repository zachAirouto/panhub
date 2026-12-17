<template>
  <section class="catalog">
    <header :class="{ 'men-heading': active?.slug === 'men' }">
      <p>5i分享 / {{ active?.name || "精选频道" }}</p>
      <h1>{{ active?.summary || active?.name || "全部频道资源" }}</h1>
      <p v-if="active?.slug === 'men'">想改善第一印象，可以先看形象课；想练出自信，可以从思维、情绪和人际关系入手。</p>
    </header>
    <a
      v-if="active?.slug === 'ai'"
      class="dev-tool"
      href="https://airouto.com/?utm_source=mctd&utm_medium=ai_channel&utm_campaign=dev_tool"
      target="_blank"
      rel="noopener noreferrer nofollow">
      <span class="dev-tool__label">开发者工具</span>
      <span class="dev-tool__body">
        <strong>Airouto API 中转</strong>
        <small>稳定、低延迟的 AI 模型接口中转，按量计费 · 点击了解 ↗</small>
      </span>
    </a>
    <nav class="channel-tabs" aria-label="筛选资源频道">
      <NuxtLink to="/channels/all" :aria-current="showAll ? 'page' : undefined">全部</NuxtLink>
      <NuxtLink v-for="channel in data" :key="channel.slug" :to="'/channels/' + channel.slug" :aria-current="active === channel ? 'page' : undefined">{{ channel.name }}</NuxtLink>
    </nav>
    <div class="catalog-controls">
      <input type="search" v-model.trim="term" aria-label="搜索频道资源" placeholder="搜索课程、主题或关键词">
      <span role="status">{{ results.length }} 份资源</span>
      <button
        v-if="results.length"
        type="button"
        class="batch-toggle"
        :class="{ 'is-on': batch.selectionMode.value }"
        @click="batch.selectionMode.value ? batch.exit() : (batch.selectionMode.value = true)">
        {{ batch.selectionMode.value ? '退出批量' : '批量复制' }}
      </button>
    </div>
    <p v-if="error" role="alert">资源暂时无法读取。<button type="button" @click="refresh()">重新加载</button></p>
    <p v-else-if="!results.length">没有找到匹配的资源。<button v-if="term" type="button" @click="term = ''">清除关键词</button></p>
    <ul v-else :class="{ 'is-batching': batch.selectionMode.value }">
      <li v-for="item in results" :key="item.id">
        <label v-if="batch.selectionMode.value && item.url" class="batch-pick" :class="{ 'is-picked': batch.isPicked(item.url) }">
          <input
            type="checkbox"
            :checked="batch.isPicked(item.url)"
            @change="batch.toggle({ key: item.url, title: item.title, url: item.url, code: item.code })">
          <span class="batch-pick__box" aria-hidden="true"></span>
        </label>
        <component :is="item.url ? 'a' : 'div'" class="entry" :href="item.url || undefined" :target="item.url ? '_blank' : undefined" :rel="item.url ? 'noopener noreferrer' : undefined">
          <small v-if="item.tags.length" class="topic">{{ item.tags.slice(0, 2).join(' · ') }}</small>
          <strong>{{ item.title }}</strong>
          <p v-if="item.desc">{{ item.desc }}</p>
          <span v-if="item.url">{{ item.platform }} <template v-if="item.code"> · 提取码 {{ item.code }}</template> ↗</span>
          <span v-else>{{ item.inMiniApp ? '微信扫码，在盘搜小能手领取' : '网盘链接暂未开放' }}</span>
        </component>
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
</template>
<script setup lang="ts">
import { useWebChannels } from "~/composables/useWebChannels";
import { useBatchSelection } from "~/composables/useBatchSelection";

const toast = inject<(msg: string, type?: "info" | "success" | "error") => void>("showToast");
const batch = useBatchSelection();
const batchEntries = computed(() =>
  results.value.filter((i) => i.url).map((i) => ({ key: i.url, title: i.title, url: i.url, code: i.code || "" }))
);
async function onCopy() {
  try {
    const n = await batch.copySelected();
    toast?.(`已复制 ${n} 条资源的标题、链接与提取码`, "success");
  } catch {
    toast?.("复制失败，请检查浏览器剪贴板权限", "error");
  }
}

const route = useRoute();
const { data, error, refresh } = await useWebChannels();
// 默认进入「副业变现」频道；/channels/all 才展示全部，置顶资源排最前
const DEFAULT_SLUG = "side";
const slug = computed(() => {
  const raw = route.params.channel;
  return !raw || raw === "all" ? (raw === "all" ? "all" : DEFAULT_SLUG) : String(raw);
});
const showAll = computed(() => slug.value === "all");
const active = computed(() => showAll.value ? undefined : data.value?.find(channel => channel.slug === slug.value));
if (!error.value && route.params.channel && route.params.channel !== "all" && !active.value) {
  throw createError({ statusCode: 404, statusMessage: "Channel not found" });
}
const term = ref("");
watch(() => route.params.channel, () => { term.value = ""; });
const results = computed(() => {
  const items = active.value?.items
    ?? (showAll.value
      ? [...(data.value?.flatMap(channel => channel.items) ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned))
      : []);
  const query = term.value.toLowerCase();
  return items.filter(item => [item.title, item.desc, ...item.tags].join(" ").toLowerCase().includes(query));
});
/* ---------- SEO：频道页是内容最实的页面，给足独立元信息 ---------- */
const config = useRuntimeConfig();
const siteUrl = ((config.public?.siteUrl as string) || "").replace(/\/$/, "");

// canonical 归一：/channels/ 实际展示副业变现，指向 /channels/side 避免同内容多 URL
const canonical = computed(() => {
  if (showAll.value) return `${siteUrl}/channels/all`;
  if (!route.params.channel) return `${siteUrl}/channels/${DEFAULT_SLUG}`;
  return `${siteUrl}/channels/${slug.value}`;
});

// titleTemplate 已自动追加「· 5i分享」，这里不要重复写品牌名
const seoTitle = computed(() =>
  showAll.value
    ? "全部频道网盘资源"
    : active.value
      ? `${active.value.name}网盘资源`
      : "精选频道"
);

const seoDescription = computed(() => {
  if (showAll.value) {
    const total = data.value?.reduce((n, c) => n + (c.items?.length || 0), 0) ?? 0;
    return `5i分享精选频道，聚合副业变现、技能进阶、学习资料、英语启蒙等 ${total} 份网盘资源，含夸克、百度网盘链接与提取码，持续更新。`;
  }
  const ch = active.value;
  if (!ch) return `5i分享精选频道，聚合各类网盘资源，含提取码，免费领取。`;
  const count = ch.items?.length ?? 0;
  const summary = ch.summary ? `${ch.summary}。` : "";
  return `${ch.name}精选网盘资源，共 ${count} 份。${summary}聚合夸克、百度、阿里云盘等平台分享链接，含提取码，可直接打开保存。`;
});

useSeoMeta({
  title: () => seoTitle.value,
  description: () => seoDescription.value,
  ogTitle: () => `${seoTitle.value} · 5i分享`,
  ogDescription: () => seoDescription.value,
  ogType: "website",
  ogUrl: () => canonical.value,
  ogImage: `${siteUrl}/og.png`,
  twitterCard: "summary_large_image",
  twitterTitle: () => `${seoTitle.value} · 5i分享`,
  twitterDescription: () => seoDescription.value,
  robots: "index, follow, max-image-preview:large",
});

useHead({
  link: computed(() => [{ rel: "canonical", href: canonical.value }]),
  script: computed(() => [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "5i分享", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "精选频道", item: `${siteUrl}/channels/` },
          ...(showAll.value ? [] : [{
            "@type": "ListItem",
            position: 3,
            name: active.value?.name || "精选频道",
            item: canonical.value,
          }]),
        ],
      }),
    },
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: showAll.value ? "全部频道网盘资源" : `${active.value?.name || ""}网盘资源`,
        numberOfItems: results.value.length,
        itemListElement: results.value
          .filter((item) => item.url)
          .slice(0, 20)
          .map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: item.title,
            url: item.url,
          })),
      }),
    },
  ]),
});
</script>
<style scoped>
.catalog { padding-block:12px 100px }
.catalog header { border-bottom:1px solid var(--border-medium); padding-bottom:18px }
.catalog header p { margin:6px 0; color:var(--text-secondary); font-size:14px }
.catalog h1 { margin:8px 0; font-size:36px; line-height:1.25 }
.dev-tool { display:flex; align-items:center; gap:14px; margin:18px 0 4px; padding:12px 16px; border:1px solid var(--border-medium); border-radius:8px; text-decoration:none; background:var(--bg-glass, transparent) }
.dev-tool:hover { border-color:#a88745 }
.dev-tool__label { flex:none; padding:3px 9px; border:1px solid #a88745; border-radius:999px; color:#c9a961; font-size:12px }
.dev-tool__body { display:flex; flex-direction:column; gap:3px; min-width:0 }
.dev-tool__body strong { color:var(--text-primary); font-size:14px }
.dev-tool__body small { color:var(--text-secondary); font-size:12px }
.channel-tabs { display:flex; flex-wrap:wrap; gap:5px; margin:22px 0 14px }
.channel-tabs a { padding:10px 13px; color:var(--text-primary); text-decoration:none; border-radius:6px; font-size:14px }
.channel-tabs a[aria-current=page] { background:#242526; color:#f2dca7 }
.catalog-controls { display:flex; align-items:center; gap:12px; justify-content:space-between; color:var(--text-secondary); font-size:13px }
.batch-toggle { padding:6px 12px; border:1px solid var(--border-medium,#d5ccbb); border-radius:7px; background:transparent; color:var(--text-primary); font-size:13px; cursor:pointer; white-space:nowrap }
.batch-toggle:hover { background:var(--bg-secondary,#f5f5f5) }
.batch-toggle.is-on { background:#242526; color:#f2dca7; border-color:#242526 }
.catalog ul.is-batching li { position:relative; padding-left:30px }
.batch-pick { position:absolute; left:0; top:24px; display:flex; align-items:center; cursor:pointer; z-index:2 }
.batch-pick input { position:absolute; opacity:0; width:18px; height:18px; margin:0; cursor:pointer }
.batch-pick__box { width:18px; height:18px; border:1.5px solid var(--border-medium,#b9a678); border-radius:4px; background:var(--bg-primary,#fff); display:block; transition:background .15s,border-color .15s }
.batch-pick input:checked + .batch-pick__box { background:#b8860b; border-color:#b8860b }
.batch-pick__box::after { content:""; display:block; width:5px; height:9px; margin:2px 0 0 5px; border:solid #fff; border-width:0 2px 2px 0; opacity:0; transform:rotate(45deg) }
.batch-pick.is-picked .batch-pick__box::after { opacity:1 }
@media(max-width:640px){ .catalog-controls { flex-wrap:wrap } .batch-toggle { order:3 } }
.catalog-controls input { min-width:0; width:min(440px,72%); padding:11px; border:1px solid var(--border-medium); background:var(--bg-primary); color:var(--text-primary); border-radius:6px }
.catalog ul { padding:0; list-style:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:24px }
.catalog li { border-bottom:1px solid var(--border-light) }
.catalog li .entry { display:grid; align-content:space-between; gap:10px; height:100%; padding:16px 2px; text-decoration:none; color:var(--text-primary); overflow-wrap:anywhere }
.catalog li a:hover strong { text-decoration:underline }
.catalog li span { color:var(--text-secondary); font-size:12px }
.catalog li p { margin:0; font-size:14px; line-height:1.65; color:var(--text-secondary) }
.catalog li .topic { color:#785822; font-size:12px }
.catalog header.men-heading { border-left:4px solid #a88745; padding:8px 0 12px 18px }
.catalog li i { font-style:normal; margin-left:4px }
@media(max-width:640px){.catalog ul{grid-template-columns:1fr}.catalog h1{font-size:28px}.channel-tabs a{padding:9px 8px}.catalog{padding-bottom:150px}}
</style>
