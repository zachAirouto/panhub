<template>
  <article v-if="guide" class="guide">
    <nav class="guide-crumb" aria-label="面包屑">
      <a href="/">5i分享</a>
      <span>/</span>
      <NuxtLink to="/guide/">使用指南</NuxtLink>
      <span>/</span>
      <span>{{ guide.keyword }}</span>
    </nav>

    <header class="guide-hero">
      <h1>{{ guide.title }}</h1>
      <p class="guide-intro">{{ guide.intro }}</p>
      <div class="guide-cta">
        <a class="guide-cta__btn" :href="`/?q=${encodeURIComponent(guide.searchTerm)}`">
          立即搜索「{{ guide.searchTerm }}」
        </a>
        <span>免费 · 无需注册 · 多来源实时检索</span>
      </div>
    </header>

    <section class="guide-body">
      <section v-for="(sec, i) in guide.sections" :key="sec.heading" class="guide-section">
        <h2>{{ i + 1 }}. {{ sec.heading }}</h2>
        <p v-for="(para, j) in sec.paragraphs" :key="j">{{ para }}</p>
        <ul v-if="sec.tips?.length" class="guide-tips">
          <li v-for="(tip, k) in sec.tips" :key="k">{{ tip }}</li>
        </ul>
      </section>

      <section class="guide-section guide-faq">
        <h2>常见问题</h2>
        <details v-for="(item, i) in guide.faq" :key="item.q" :open="i === 0">
          <summary>{{ item.q }}</summary>
          <p>{{ item.a }}</p>
        </details>
      </section>
    </section>

    <FollowNudge class="guide-nudge" variant="bottom" />

    <section class="guide-related">
      <h2>相关指南</h2>
      <ul>
        <li v-for="g in related" :key="g.slug">
          <NuxtLink :to="`/guide/${g.slug}`">{{ g.keyword }}</NuxtLink>
        </li>
      </ul>
    </section>

    <p class="guide-disclaimer">
      本站只提供公开分享链接的搜索聚合，不存储任何文件，也不提供盗版影视、付费课程或破解资源的下载。请尊重版权，只获取你有权访问的内容。
    </p>
  </article>

  <section v-else class="guide-missing">
    <h1>指南不存在</h1>
    <NuxtLink to="/guide/">返回使用指南</NuxtLink>
  </section>
</template>

<script setup lang="ts">
import { GUIDES, getGuideBySlug } from "~/config/guides";

const route = useRoute();
const config = useRuntimeConfig();
const siteUrl = ((config.public?.siteUrl as string) || "").replace(/\/$/, "");

const slug = computed(() => String(route.params.slug || ""));
const guide = computed(() => getGuideBySlug(slug.value));
const related = computed(() => GUIDES.filter((g) => g.slug !== slug.value).slice(0, 5));

if (!guide.value) {
  throw createError({ statusCode: 404, statusMessage: "指南不存在" });
}

const canonical = computed(() => `${siteUrl}/guide/${slug.value}`);

useSeoMeta({
  title: () => guide.value?.title || "使用指南",
  description: () => guide.value?.description || "",
  ogTitle: () => guide.value?.title || "",
  ogDescription: () => guide.value?.description || "",
  ogType: "article",
  ogUrl: () => canonical.value,
  twitterCard: "summary_large_image",
  twitterTitle: () => guide.value?.title || "",
  twitterDescription: () => guide.value?.description || "",
  robots: "index, follow, max-image-preview:large",
});

useHead({
  link: computed(() => [{ rel: "canonical", href: canonical.value }]),
  meta: computed(() => [
    { name: "keywords", content: guide.value?.keywords.join(", ") || "" },
  ]),
  script: computed(() => {
    const g = guide.value;
    if (!g) return [];
    const breadcrumb = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "5i分享", item: `${siteUrl}/` },
        { "@type": "ListItem", position: 2, name: "使用指南", item: `${siteUrl}/guide/` },
        { "@type": "ListItem", position: 3, name: g.keyword, item: canonical.value },
      ],
    };
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: g.faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    };
    const article = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.description,
      url: canonical.value,
      publisher: { "@type": "Organization", name: "5i分享" },
    };
    return [breadcrumb, faq, article].map((data) => ({
      type: "application/ld+json",
      innerHTML: JSON.stringify(data),
    }));
  }),
});
</script>

<style scoped>
.guide {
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
.guide-crumb a:hover {
  color: var(--secondary);
}
.guide-hero {
  padding: 28px 30px;
  border-radius: var(--radius-xl);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
}
.guide-hero h1 {
  margin: 0 0 14px;
  font-size: clamp(22px, 3.4vw, 30px);
  line-height: 1.35;
  color: var(--text-primary);
}
.guide-intro {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.85;
  color: var(--text-secondary);
}
.guide-cta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
}
.guide-cta__btn {
  display: inline-flex;
  align-items: center;
  padding: 10px 20px;
  border-radius: 999px;
  background: linear-gradient(135deg, #a9834b, #c9a961);
  color: #fff;
  font-size: 14px;
  text-decoration: none;
  box-shadow: 0 10px 24px -14px rgba(169, 131, 75, 0.9);
}
.guide-cta__btn:hover {
  filter: brightness(1.05);
}
.guide-cta span {
  font-size: 12.5px;
  color: var(--text-tertiary);
}
.guide-body {
  margin-top: 22px;
}
.guide-section {
  padding: 22px 26px;
  margin-bottom: 16px;
  border-radius: var(--radius-lg);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
}
.guide-section h2 {
  margin: 0 0 14px;
  font-size: 18px;
  color: var(--text-primary);
}
.guide-section p {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.9;
  color: var(--text-secondary);
}
.guide-tips {
  margin: 8px 0 0;
  padding-left: 20px;
}
.guide-tips li {
  margin-bottom: 6px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--text-secondary);
}
.guide-faq details {
  border-top: 1px solid var(--border-light);
  padding: 12px 0;
}
.guide-faq details:first-of-type {
  border-top: 0;
}
.guide-faq summary {
  cursor: pointer;
  font-size: 14.5px;
  font-weight: 500;
  color: var(--text-primary);
  list-style: none;
}
.guide-faq details p {
  margin: 10px 0 0;
}
.guide-nudge {
  margin: 22px 0;
}
.guide-related {
  padding: 20px 26px;
  border-radius: var(--radius-lg);
  background: var(--bg-glass);
  border: 1px solid var(--border-light);
}
.guide-related h2 {
  margin: 0 0 12px;
  font-size: 16px;
  color: var(--text-primary);
}
.guide-related ul {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.guide-related a {
  font-size: 14px;
  color: var(--secondary);
  text-decoration: none;
}
.guide-related a:hover {
  text-decoration: underline;
}
.guide-disclaimer {
  margin: 22px 4px 0;
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--text-tertiary);
}
.guide-missing {
  width: min(860px, calc(100% - 32px));
  margin: 60px auto;
  text-align: center;
}
@media (max-width: 640px) {
  .guide-hero,
  .guide-section,
  .guide-related {
    padding: 20px 18px;
  }
}
</style>
