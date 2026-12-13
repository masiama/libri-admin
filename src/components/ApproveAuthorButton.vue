<script setup lang="ts">
import { storeToRefs } from "pinia";
import { ref, watch } from "vue";

import { approveAuthor } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showSuccessToast } from "@/utils";

const props = defineProps<{ name: string }>();
const emit = defineEmits<{ (e: "approved"): void }>();

const open = ref(false);
const busy = ref(false);
const name = ref(props.name);

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

watch(open, (isOpen) => {
  if (isOpen) name.value = props.name;
});

const approve = () => {
  if (busy.value || !isOnline.value || !name.value.trim()) return;
  busy.value = true;
  return approveAuthor({ name: name.value.trim() })
    .then(() => {
      emit("approved");
      open.value = false;
      showSuccessToast(toast, "Author approved successfully!");
    })
    .catch(catchPromiseError(toast, "An error occurred while approving the author."))
    .finally(() => (busy.value = false));
};
</script>

<template>
  <UModal
    v-model:open="open"
    title="Approve author"
    description="Change how the name is written if needed. Other cases of this name in books are renamed to match."
  >
    <UButton
      icon="i-lucide-check"
      aria-label="Approve author"
      square
      variant="ghost"
      :disabled="!isOnline"
    />

    <template #body>
      <UInput v-model="name" class="w-full" @keydown.enter="approve" />
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="ghost" label="Cancel" @click="open = false" />
        <UButton
          label="Approve"
          loading-auto
          :disabled="!isOnline || !name.trim()"
          @click="approve"
        />
      </div>
    </template>
  </UModal>
</template>
