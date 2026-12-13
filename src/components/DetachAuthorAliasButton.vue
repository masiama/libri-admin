<script setup lang="ts">
import { storeToRefs } from "pinia";
import { ref } from "vue";

import { detachAuthorAlias } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showSuccessToast } from "@/utils";

const props = defineProps<{ name: string }>();
const emit = defineEmits<{ (e: "detached"): void }>();

const open = ref(false);

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const detach = () =>
  detachAuthorAlias({ name: props.name })
    .then(({ restored, skipped }) => {
      emit("detached");
      open.value = false;
      showSuccessToast(
        toast,
        `Spelling detached. Books restored: ${restored}.${skipped ? ` Skipped because they were edited: ${skipped}.` : ""}`,
      );
    })
    .catch(catchPromiseError(toast, "An error occurred while detaching the spelling."));
</script>

<template>
  <UModal
    v-model:open="open"
    :title="`Detach ${name}?`"
    description="This gives the spelling back to the books that had it. Books edited since are left as they are."
  >
    <UButton
      icon="i-lucide-unlink"
      :aria-label="`Detach ${name}`"
      size="xs"
      square
      variant="ghost"
      color="neutral"
      :disabled="!isOnline"
    />

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="Cancel" @click="open = false" />
        <UButton label="Detach" loading-auto :disabled="!isOnline" @click="detach" />
      </div>
    </template>
  </UModal>
</template>
