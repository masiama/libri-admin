import type { TableColumn } from "@nuxt/ui";
import type { ColumnSizingState } from "@tanstack/table-core";
import { useLocalStorage } from "@vueuse/core";
import { h } from "vue";

import ResizableHeader from "@/components/ResizableHeader.vue";

const DEFAULT_MIN_SIZE = 60;

export function useColumnResize<T>(columns: TableColumn<T>[], storageKey: string) {
  const columnSizing = useLocalStorage<ColumnSizingState>(`column-sizing:${storageKey}`, {});

  for (const column of columns) {
    column.minSize ??= column.size ?? DEFAULT_MIN_SIZE;
    column.meta = {
      ...column.meta,
      style: {
        ...column.meta?.style,
        th: (header) =>
          column.size !== undefined || header.column.id in columnSizing.value
            ? `width: ${header.column.getSize()}px`
            : "",
      },
    };
    const label = column.header;
    if (typeof label === "string" && column.enableResizing !== false) {
      column.header = ({ header }) => h(ResizableHeader, { header, label });
    }
  }

  return columnSizing;
}
