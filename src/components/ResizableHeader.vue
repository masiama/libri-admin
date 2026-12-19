<script setup lang="ts">
import type { Header } from "@tanstack/table-core";

defineProps<{ header: Header<any, unknown>; label: string }>();
</script>

<template>
  <span class="whitespace-nowrap">{{ label }}</span>
  <ColumnResizeHandle :header="header" />
</template>
