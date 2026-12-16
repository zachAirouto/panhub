<template>
  <article class="guide-index">
    <nav class="guide-crumb" aria-label="面包屑">
      <a href="/">5i分享</a>
      <span>/</span>
      <span>使用指南</span>
    </nav>
    <header>
      <h1>网盘搜索使用指南</h1>
      <p>从搜索方法到提取码用法，一篇讲清一个问题的原创教程。全部免费，无需注册。</p>
    </header>
    <ul class="guide-list">
      <li v-for="g in guides" :key="g.slug">
        <NuxtLink :to="`/guide/${g.slug}`">
          <strong>{{ g.keyword }}</strong>
          <span>{{ g.title }}</span>
          <p>{{ g.description }}</p>
        </NuxtLink>
      </li>
    </ul>
  </article>
</template>

<script setup lang="ts">
import { GUIDES } from "~/config/guides";

const config = useRuntimeConfig();
const siteUrl = ((config.public?.siteUrl as string) || "").replace(/\/$/, "");
const guides = GUIDES;

useSeoMeta({
  title: "网盘搜索使用指南 · 夸克/百度/阿里云盘搜索教程",
  description:
    "网盘搜索怎么用？这里汇总夸克网盘搜索、百度网盘搜索工具、网盘提取码用法等原创教程，免费、无需注册。",
  ogType: "website",
  ogUrl: `${siteUrl}/guide/`,
  robots: "index, follow",
});
</script>

<style scoped>
.guide-index {
  width: min(860px, calc(100% - 32px));
  margin: 28px auto 60px;
}
.guide-crumb {
  display: flex;
  gap: 8px;
  font-size: 13px;
  color: var(--text-tertiary);
  margin-bottom: 20px;
}
.guide-crumb a {
  color: var(--text-secondary);
  text-decoration: none;
}
.guide-index header h1 {
  margin: 0 0 10px;
  font-size: clamp(24px, 3.4vw, 32px);
  color: var(--text-primary);
}
.guide-index header p {
  margin: 0 0 26px;
  font-size: 14.5px;
  color: var(--text-secondary);
}
.guide-list {
  display: grid;
  gap: 12px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.guide-list a {
  display: block;
  padding: 18px 22px;
  border-radius: var(--radius-lg);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
  text-decoration: none;
}
.guide-list a:hover {
  border-color: var(--secondary);
}
.guide-list strong {
  display: block;
  font-size: 12px;
  color: var(--secondary);
  margin-bottom: 4px;
}
.guide-list span {
  display: block;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 6px;
}
.guide-list p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-secondary);
}
</style>
