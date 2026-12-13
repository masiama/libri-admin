<script setup lang="ts">
import { watch } from "vue";

import type { PaginatedResponse } from "@/composables/usePagination";

const props = defineProps<{
  title: string;
  placeholder: string;
  data: PaginatedResponse<unknown> | null;
  loading: boolean;
  disabled: boolean;
}>();

const search = defineModel<string>("search", { required: true });
const page = defineModel<number>("page", { required: true });

watch(
  () => props.data,
  (data) => {
    if (data && !data.content.length && page.value > 1) page.value = 1;
  },
);
</script>

<template>
  <section class="flex min-h-0 min-w-0 flex-col" :aria-label="title">
    <div class="border-default flex items-center gap-3 border-b px-4 py-2">
      <h2 class="font-semibold">{{ title }}</h2>
      <UInput
        v-model="search"
        class="ml-auto w-full max-w-xs"
        icon="i-lucide-search"
        :placeholder="placeholder"
        :disabled="disabled"
      />
    </div>

    <slot name="banner" />

    <ul class="divide-default grow divide-y overflow-y-auto" :class="{ 'opacity-60': loading }">
      <slot />
      <li v-if="data && !data.content.length" class="text-muted px-4 py-2">No authors</li>
    </ul>

    <div class="border-default flex h-12 shrink-0 items-center justify-center border-t">
      <UPagination
        v-if="data && data.page.totalElements > data.page.size"
        v-model:page="page"
        :total="data.page.totalElements"
        :items-per-page="data.page.size"
        :disabled="disabled"
      />
    </div>
  </section>
</template>
