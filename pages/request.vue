<template>
  <section class="request-page">
    <h1>求资源</h1>
    <p class="intro">站内没搜到的资源，在这里告诉站长。留下邮箱或微信，找到后直接发给你。</p>
    <ResourceRequest :keyword="preset" />
  </section>
</template>

<script setup lang="ts">
const route = useRoute();
const preset = String(route.query.q || "").trim().slice(0, 100);
useHead({ title: "求资源 · 5i分享", meta: [{ name: "description", content: "没搜到资源？留下邮箱或微信，站长找到后发给你。" }] });
</script>

<style scoped>
.request-page { max-width: 640px; margin: 0 auto; padding: 24px 0; }
.request-page h1 { font-size: 26px; margin: 0 0 8px; }
.intro { color: var(--text-secondary, #55555f); line-height: 1.8; }
</style>
