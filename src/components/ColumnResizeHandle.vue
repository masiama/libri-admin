<script setup lang="ts">
import type { Header } from "@tanstack/table-core";
import { computed, ref } from "vue";

const { header } = defineProps<{ header: Header<any, unknown> }>();

const isResizing = ref(false);

const next = computed(() => header.headerGroup.headers[header.index + 1]);
const canResize = computed(() => header.column.getCanResize() && next.value?.column.getCanResize());

function headerMinWidth(th: HTMLElement) {
  const style = getComputedStyle(th);
  let width = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  for (const child of th.children as HTMLCollectionOf<HTMLElement>) {
    if (child.dataset.resizeHandle !== undefined) continue;
    const margin = getComputedStyle(child);
    width += child.offsetWidth + parseFloat(margin.marginLeft) + parseFloat(margin.marginRight);
  }
  return Math.ceil(width);
}

function startResize(event: PointerEvent) {
  const th = (event.target as HTMLElement).closest("th");
  const nextTh = th?.nextElementSibling as HTMLElement | null;
  if (!th || !nextTh || !next.value) return;
  const { table } = header.getContext();
  const headers = table.getHeaderGroups().at(-1)!.headers;
  const ths = [...th.parentElement!.children] as HTMLElement[];

  const pinned: Record<string, number> = {};
  headers.forEach((other, i) => {
    const def = other.column.columnDef;
    def.minSize = Math.max(def.minSize ?? 0, headerMinWidth(ths[i]!));
    if (other.column.getCanResize()) pinned[other.column.id] = ths[i]!.offsetWidth;
  });
  const minWidth = header.column.columnDef.minSize!;
  const nextMin = next.value.column.columnDef.minSize!;
  const startX = event.clientX;
  const startWidth = th.offsetWidth;
  const nextStartWidth = nextTh.offsetWidth;
  isResizing.value = true;

  const move = (e: PointerEvent) => {
    const delta = Math.min(
      Math.max(e.clientX - startX, minWidth - startWidth),
      nextStartWidth - nextMin,
    );
    table.setColumnSizing((prev) => ({
      ...prev,
      ...pinned,
      [header.column.id]: startWidth + delta,
      [next.value!.column.id]: nextStartWidth - delta,
    }));
  };
  const stop = () => {
    isResizing.value = false;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}
</script>

<template>
  <div
    v-if="canResize"
    data-resize-handle
    class="hover:bg-primary/50 absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none select-none"
    :class="{ 'bg-primary': isResizing }"
    @pointerdown.stop.prevent="startResize"
    @click.stop
  />
</template>
