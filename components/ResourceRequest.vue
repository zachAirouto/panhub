<template>
  <div class="rr-card">
    <h3>没搜到？告诉站长，帮你找</h3>
    <div class="rr-qr"><img src="/wechat-qr.jpg" width="120" height="120" alt="5i分享公众号二维码" /><div><strong>先关注公众号「5i分享」</strong><p>私信发你想要的资源名，站长找到后在公众号里回你；新资源和失效补链也会在公众号推送。</p></div></div>
    <p>不方便关注的，留下资源名和邮箱/微信，找到后站长直接发给你。</p>
    <form v-if="!done" @submit.prevent="submit">
      <input v-model="resource" type="text" maxlength="100" placeholder="想要的资源名，如：某课程 / 某电影" required />
      <input v-model="contact" type="text" maxlength="80" placeholder="邮箱或微信号（找到后发到这里）" required />
      <textarea v-model="note" maxlength="300" rows="2" placeholder="补充说明（可选）：版本、清晰度、网盘偏好…"></textarea>
      <button type="submit" :disabled="sending">{{ sending ? "提交中…" : "提交求资源" }}</button>
      <p v-if="error" class="rr-error">{{ error }}</p>
    </form>
    <p v-else class="rr-done">已收到！站长找到后会通过你留的联系方式发给你。</p>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ keyword?: string }>();
const resource = ref(props.keyword || "");
const contact = ref("");
const note = ref("");
const sending = ref(false);
const done = ref(false);
const error = ref("");
watch(() => props.keyword, (v) => { if (v && !resource.value) resource.value = v; });

async function submit() {
  error.value = "";
  if (!resource.value.trim() || !contact.value.trim()) { error.value = "资源名和联系方式都要填"; return; }
  sending.value = true;
  try {
    const res: any = await $fetch("/api/resource-request", {
      method: "POST",
      body: { resource: resource.value.trim(), contact: contact.value.trim(), note: note.value.trim() },
    });
    if (res?.code === 0) done.value = true;
    else error.value = res?.message || "提交失败，请稍后再试";
  } catch { error.value = "提交失败，请稍后再试"; }
  sending.value = false;
}
</script>

<style scoped>
.rr-card { max-width: 560px; margin: 16px auto; padding: 20px; border: 1px solid var(--border-light, #e9e5db); border-radius: 16px; background: var(--bg-primary, #fff); text-align: left; }
.rr-card h3 { margin: 0 0 6px; font-size: 17px; }
.rr-card p { margin: 0 0 12px; font-size: 13.5px; color: var(--text-secondary, #55555f); line-height: 1.7; }
.rr-card form { display: flex; flex-direction: column; gap: 10px; }
.rr-card input, .rr-card textarea { padding: 11px 12px; border: 1px solid var(--border-medium, #d7d1c3); border-radius: 10px; font-size: 14px; background: transparent; color: inherit; }
.rr-card button { padding: 12px; border: none; border-radius: 10px; background: #263f39; color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }
.rr-card button:disabled { opacity: .6; }
.rr-qr { display:flex; gap:14px; align-items:center; margin-bottom:14px; } .rr-qr img { border-radius:10px; } .rr-error { color: #b3261e !important; margin: 0 !important; }
.rr-done { color: #0f7a52 !important; font-weight: 700; }
</style>
