<script setup lang="ts">
import type { Header } from "@tanstack/table-core";
import { storeToRefs } from "pinia";

import { useApiStatusStore } from "@/stores/apiStatus";

defineProps<{ header: Header<any, unknown>; label: string }>();

const { isOnline } = storeToRefs(useApiStatusStore());
</script>

<template>
  <UButton
    color="neutral"
    variant="ghost"
    :label="label"
    :icon="
      header.column.getIsSorted()
        ? header.column.getIsSorted() === 'asc'
          ? 'i-lucide-arrow-up-narrow-wide'
          : 'i-lucide-arrow-down-wide-narrow'
        : 'i-lucide-arrow-up-down'
    "
    class="-mx-2.5"
    @click="() => header.column.toggleSorting(header.column.getIsSorted() === 'asc')"
    :disabled="!isOnline"
  />
  <ColumnResizeHandle :header="header" />
</template>
