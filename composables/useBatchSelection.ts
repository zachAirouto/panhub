import { computed, ref } from "vue";

/**
 * 批量选择：页面本地实例，避免 SSR 跨请求串号。
 * 每个资源需提供稳定 key（一般用 url）、标题、链接、可选提取码。
 */
export interface BatchEntry {
  key: string;
  title: string;
  url: string;
  code?: string;
}

export function useBatchSelection() {
  // key -> entry，用 Map 保证顺序即勾选顺序
  const picked = ref<Map<string, BatchEntry>>(new Map());
  const selectionMode = ref(false);

  const count = computed(() => picked.value.size);
  const selected = computed(() => Array.from(picked.value.values()));
  const hasSelection = computed(() => picked.value.size > 0);

  function isPicked(key: string) {
    return picked.value.has(key);
  }

  function toggle(entry: BatchEntry) {
    const next = new Map(picked.value);
    if (next.has(entry.key)) next.delete(entry.key);
    else next.set(entry.key, entry);
    picked.value = next;
  }

  function selectAll(entries: BatchEntry[]) {
    const next = new Map(picked.value);
    entries.forEach((e) => next.set(e.key, e));
    picked.value = next;
  }

  function clear() {
    picked.value = new Map();
  }

  function exit() {
    clear();
    selectionMode.value = false;
  }

  /** 生成"标题 + 链接 + 提取码"逐条文本，条目间空行分隔 */
  function formatText(entries: BatchEntry[]): string {
    return entries
      .map((e) => {
        const lines = [e.title.trim(), e.url.trim()];
        if (e.code && e.code.trim()) lines.push(`提取码：${e.code.trim()}`);
        return lines.join("\n");
      })
      .join("\n\n");
  }

  async function copySelected(): Promise<number> {
    const list = selected.value;
    if (!list.length) return 0;
    const text = formatText(list);
    await navigator.clipboard.writeText(text);
    return list.length;
  }

  return {
    picked,
    selectionMode,
    count,
    selected,
    hasSelection,
    isPicked,
    toggle,
    selectAll,
    clear,
    exit,
    formatText,
    copySelected,
  };
}
