<template>
  <section class="spot" aria-labelledby="channel-heading">
    <div class="spot-heading">
      <h2 id="channel-heading">精选频道</h2>
      <NuxtLink to="/channels/">全部资源 <span aria-hidden="true">↗</span></NuxtLink>
    </div>
    <div class="spot-grid">
      <NuxtLink v-for="channel in data" :key="channel.slug" :to="'/channels/' + channel.slug" class="spot-item" :class="'tone-' + channel.slug">
        <span class="spot-top"><strong>{{ channel.name }}</strong><span aria-hidden="true">↗</span></span>
        <span class="spot-example">{{ channel.summary || channel.items[0]?.title }}</span>
        <small>{{ channel.items.length }} 份资源</small>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useWebChannels } from "~/composables/useWebChannels";
const { data } = await useWebChannels();
</script>

<style scoped>
.spot-heading, .spot-top { display:flex; align-items:center; justify-content:space-between; gap:8px }
.spot-heading { margin-bottom:10px }
.spot-heading h2 { margin:0; font-size:21px }
.spot-heading a { color:var(--text-secondary); font-size:13px }
.spot-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px }
.spot-item { display:grid; align-content:start; gap:7px; padding:16px; border-radius:8px; color:white; text-decoration:none; border-top:3px solid var(--edge); background:var(--surface) }
.spot-grid { --surface:#233d38; --edge:#95cab3 }
.tone-business { --surface:#382f25; --edge:#dfbb7e }
.tone-men { --surface:#29384a; --edge:#a4c3df }
.spot-top { font-size:19px }
.spot-top span,.spot-item small { color:var(--edge) }
.spot-example { font-size:13px; line-height:1.6; overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2 }
.spot-item small { font-size:12px }
.spot-item:hover strong,.spot-item:focus-visible strong { text-decoration:underline }
@media(max-width:640px) {
  .spot-grid { gap:5px }
  .spot-item { padding:10px 7px; gap:5px }
  .spot-top { font-size:15px }
  .spot-top span { display:none }
  .spot-example { font-size:12px; min-height:3.2em }
}
</style>
