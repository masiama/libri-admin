<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";

import { useApiStatusStore } from "@/stores/apiStatus";

type State = { icon: string; color: string; label: string };

const verified = defineModel<boolean>();
const { isOnline } = storeToRefs(useApiStatusStore());

const state = computed<State>(() =>
  verified.value === undefined
    ? { icon: "i-lucide-minus", color: "neutral", label: "All books" }
    : verified.value
      ? { icon: "i-lucide-check", color: "success", label: "Verified only" }
      : { icon: "i-lucide-x", color: "error", label: "Not verified only" },
);

const cycle = () =>
  (verified.value = verified.value === undefined ? true : verified.value ? false : undefined);
</script>

<template>
  <UTooltip :text="state.label">
    <UButton
      :icon="state.icon"
      :color="state.color"
      :aria-label="state.label"
      square
      variant="outline"
      :disabled="!isOnline"
      @click="cycle"
    />
  </UTooltip>
</template>
