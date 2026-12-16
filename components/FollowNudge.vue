<template>
  <Transition name="nudge">
    <aside
      v-if="visible"
      class="nudge"
      :class="[`nudge--${variant}`, { 'nudge--bare': bare, 'nudge--compact': compact }]"
      :aria-label="label">
      <img
        v-if="!bare"
        class="nudge__qr"
        src="/wechat-qr.jpg"
        alt="5i分享公众号二维码"
        width="72"
        height="72"
        loading="lazy" />
      <div class="nudge__body">
        <p class="nudge__line">{{ line }}</p>
        <p v-if="!bare" class="nudge__sub">微信搜「5i分享」· 小程序「盘搜小能手」</p>
      </div>
      <button
        v-if="dismissible"
        class="nudge__close"
        type="button"
        aria-label="关闭提示"
        @click="$emit('close')">×</button>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
/**
 * 价值型软引导：只讲用户能得到什么（补链 / 补资源 / 提醒），
 * 不写「关注我」，不遮挡搜索结果，不强制关注。
 */
type Variant = "copied" | "empty" | "expired" | "bottom";

const props = withDefaults(
  defineProps<{
    variant: Variant;
    visible?: boolean;
    bare?: boolean;
    compact?: boolean;
    dismissible?: boolean;
  }>(),
  {
    visible: true,
    bare: false,
    compact: false,
    dismissible: false,
  }
);

defineEmits(["close"]);

const COPY: Record<Variant, { line: string; label: string }> = {
  copied: {
    line: "复制好了？链接若失效，公众号回复关键词可申请补链",
    label: "补链提示",
  },
  empty: {
    line: "没搜到？在公众号留言想要的关键词，我们按需补资源",
    label: "求资源提示",
  },
  expired: {
    line: "链接失效？公众号回复关键词，可申请补链",
    label: "补链提示",
  },
  bottom: {
    line: "订阅关键词，有新资源第一时间提醒你",
    label: "订阅提醒",
  },
};

const line = computed(() => COPY[props.variant].line);
const label = computed(() => COPY[props.variant].label);
</script>

<style scoped>
.nudge {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--border-light, #e5e7eb);
  border-radius: 12px;
  background: var(--bg-glass, rgba(255, 255, 255, 0.72));
  color: var(--text-secondary, #6b7280);
}

.nudge__qr {
  flex: none;
  width: 72px;
  height: 72px;
  object-fit: contain;
  border-radius: 6px;
  background: #fff;
}

.nudge__body {
  min-width: 0;
  flex: 1;
}

.nudge__line {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--text-primary, #1f2937);
}

.nudge__sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-tertiary, #9ca3af);
}

.nudge__close {
  flex: none;
  width: 24px;
  height: 24px;
  line-height: 22px;
  text-align: center;
  border: 1px solid var(--border-light, #e5e7eb);
  border-radius: 50%;
  background: transparent;
  color: var(--text-tertiary, #9ca3af);
  font-size: 16px;
  cursor: pointer;
}

.nudge__close:hover {
  color: var(--text-primary, #1f2937);
  border-color: var(--secondary, #c9a961);
}

/* 纯文字条：复制后 toast / 结果区顶栏 */
.nudge--bare {
  padding: 9px 16px;
  background: rgba(169, 131, 75, 0.1);
  border-color: rgba(169, 131, 75, 0.3);
}

.nudge--bare .nudge__line {
  font-size: 13px;
}

.nudge--compact {
  padding: 7px 12px;
}

.nudge--compact .nudge__line {
  font-size: 12.5px;
}

.nudge-enter-active,
.nudge-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.nudge-enter-from,
.nudge-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 640px) {
  .nudge__qr {
    width: 60px;
    height: 60px;
  }
  .nudge__line {
    font-size: 12.5px;
  }
}
</style>
