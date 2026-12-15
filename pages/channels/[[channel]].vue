<template>
  <section class="catalog">
    <header :class="{ 'men-heading': active?.slug === 'men' }">
      <p>5i分享 / {{ active?.name || "精选频道" }}</p>
      <h1>{{ active?.summary || active?.name || "全部频道资源" }}</h1>
      <p v-if="active?.slug === 'men'">想改善第一印象，可以先看形象课；想练出自信，可以从思维、情绪和人际关系入手。</p>
    </header>
    <nav class="channel-tabs" aria-label="筛选资源频道">
      <NuxtLink to="/channels/all" :aria-current="showAll ? 'page' : undefined">全部</NuxtLink>
      <NuxtLink v-for="channel in data" :key="channel.slug" :to="'/channels/' + channel.slug" :aria-current="active === channel ? 'page' : undefined">{{ channel.name }}</NuxtLink>
    </nav>
    <div class="catalog-controls">
      <input type="search" v-model.trim="term" aria-label="搜索频道资源" placeholder="搜索课程、主题或关键词">
      <span role="status">{{ results.length }} 份资源</span>
    </div>
    <p v-if="error" role="alert">资源暂时无法读取。<button type="button" @click="refresh()">重新加载</button></p>
    <p v-else-if="!results.length">没有找到匹配的资源。<button v-if="term" type="button" @click="term = ''">清除关键词</button></p>
    <ul v-else>
      <li v-for="item in results" :key="item.id">
        <component :is="item.url ? 'a' : 'div'" class="entry" :href="item.url || undefined" :target="item.url ? '_blank' : undefined" :rel="item.url ? 'noopener noreferrer' : undefined">
          <small v-if="item.tags.length" class="topic">{{ item.tags.slice(0, 2).join(' · ') }}</small>
          <strong>{{ item.title }}</strong>
          <p v-if="item.desc">{{ item.desc }}</p>
          <span v-if="item.url">{{ item.platform }} <template v-if="item.code"> · 提取码 {{ item.code }}</template> ↗</span>
          <span v-else>{{ item.inMiniApp ? '微信扫码，在盘搜小能手领取' : '网盘链接暂未开放' }}</span>
        </component>
      </li>
    </ul>
  </section>
</template>
<script setup lang="ts">
import { useWebChannels } from "~/composables/useWebChannels";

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
useSeoMeta({ title: () => active.value ? [active.value.name, active.value.summary].filter(Boolean).join(" · ") : "全部频道资源" });
</script>
<style scoped>
.catalog { padding-block:12px 100px }
.catalog header { border-bottom:1px solid var(--border-medium); padding-bottom:18px }
.catalog header p { margin:6px 0; color:var(--text-secondary); font-size:14px }
.catalog h1 { margin:8px 0; font-size:36px; line-height:1.25 }
.channel-tabs { display:flex; flex-wrap:wrap; gap:5px; margin:22px 0 14px }
.channel-tabs a { padding:10px 13px; color:var(--text-primary); text-decoration:none; border-radius:6px; font-size:14px }
.channel-tabs a[aria-current=page] { background:#242526; color:#f2dca7 }
.catalog-controls { display:flex; align-items:center; gap:12px; justify-content:space-between; color:var(--text-secondary); font-size:13px }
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
