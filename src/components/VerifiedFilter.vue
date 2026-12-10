<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";

import { useApiStatusStore } from "@/stores/apiStatus";

type State = { icon: string; color: string; label: string };

const verified = defineModel<boolean>();
const { isOnline } = storeToRefs(useApiStatusStore());

const state = computed<State>(() =>
  verified.value === undefined
    ? { icon: "i-lucide-minus", color: "neutral", label: "All" }
    : verified.value
      ? { icon: "i-lucide-check", color: "success", label: "Verified" }
      : { icon: "i-lucide-x", color: "error", label: "Not verified" },
);

const cycle = () =>
  (verified.value = verified.value === undefined ? true : verified.value ? false : undefined);
</script>

<template>
  <UButton
    :icon="state.icon"
    :color="state.color"
    :label="state.label"
    variant="outline"
    :disabled="!isOnline"
    @click="cycle"
  />
</template>
