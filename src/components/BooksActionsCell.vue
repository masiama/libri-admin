<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed } from "vue";

import { setBookVerified } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError } from "@/utils";
import type { Book } from "@/utils/types";

const props = defineProps<{ book: Book }>();
const emit = defineEmits<{ (e: "refetchBooks"): Promise<void> }>();

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const verifyAction = computed(() =>
  props.book.verified
    ? { label: "Revoke verification", icon: "i-lucide-x", color: "error" as const }
    : { label: "Verify", icon: "i-lucide-check", color: "success" as const },
);

const toggleVerified = () =>
  setBookVerified(props.book.isbn, { verified: !props.book.verified })
    .then(() => emit("refetchBooks"))
    .catch(catchPromiseError(toast, "An error occurred while updating the book."));
</script>

<template>
  <div class="flex gap-2">
    <UTooltip :text="verifyAction.label">
      <UButton
        :icon="verifyAction.icon"
        :color="verifyAction.color"
        :aria-label="verifyAction.label"
        square
        variant="ghost"
        loading-auto
        :disabled="!isOnline"
        @click="toggleVerified"
      />
    </UTooltip>

    <BookUpsertSlideover :book="book" @saved="$emit('refetchBooks')">
      <template #default="{ onClick }">
        <UButton icon="i-lucide-pencil" square color="neutral" variant="ghost" @click="onClick" />
      </template>
    </BookUpsertSlideover>

    <DeleteBookButton :book="book" @refetchBooks="$emit('refetchBooks')" />

    <UButton
      icon="i-lucide-external-link"
      :to="book.url"
      target="_blank"
      rel="noopener noreferrer"
      square
      color="neutral"
      variant="ghost"
    />
  </div>
</template>
