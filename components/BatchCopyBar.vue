<template>
  <Transition name="batchbar">
    <div v-if="visible" class="batch-bar" role="toolbar" aria-label="批量复制操作栏">
      <div class="batch-bar__inner">
        <span class="batch-bar__count">已选 <strong>{{ count }}</strong> 条</span>
        <div class="batch-bar__ops">
          <button type="button" class="batch-bar__btn" @click="$emit('selectall')">全选</button>
          <button type="button" class="batch-bar__btn" @click="$emit('clear')">清空</button>
          <button type="button" class="batch-bar__btn batch-bar__btn--copy" @click="$emit('copy')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            复制选中
          </button>
          <button type="button" class="batch-bar__close" title="退出批量选择" aria-label="退出批量选择" @click="$emit('exit')">×</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
defineProps<{
  visible: boolean;
  count: number;
}>();
defineEmits(["selectall", "clear", "copy", "exit"]);
</script>

<style scoped>
.batch-bar {
  position: fixed;
  left: 50%;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 130;
  max-width: calc(100vw - 24px);
}
.batch-bar__inner {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 12px 10px 18px;
  border-radius: 14px;
  background: var(--bg-primary, #fff);
  border: 1px solid var(--border-medium, #d5ccbb);
  box-shadow: 0 8px 30px rgba(17, 24, 39, 0.16);
  font-size: 14px;
  white-space: nowrap;
}
.batch-bar__count {
  color: var(--text-secondary, #555);
}
.batch-bar__count strong {
  color: #b8860b;
  font-size: 16px;
  margin: 0 2px;
}
.batch-bar__ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.batch-bar__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-medium, #d5ccbb);
  background: transparent;
  color: var(--text-primary, #222);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.batch-bar__btn:hover {
  background: var(--bg-secondary, #f5f5f5);
}
.batch-bar__btn--copy {
  background: #242526;
  color: #f2dca7;
  border-color: #242526;
}
.batch-bar__btn--copy:hover {
  background: #111;
}
.batch-bar__close {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-secondary, #888);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.batch-bar__close:hover {
  background: var(--bg-secondary, #f0f0f0);
}
.batchbar-enter-active,
.batchbar-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}
.batchbar-enter-from,
.batchbar-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}
@media (max-width: 560px) {
  .batch-bar {
    bottom: calc(8px + env(safe-area-inset-bottom, 0px));
  }
  .batch-bar__inner {
    gap: 8px;
    padding: 8px 8px 8px 12px;
    font-size: 13px;
  }
  .batch-bar__btn {
    padding: 6px 9px;
    font-size: 12px;
  }
}
</style>
