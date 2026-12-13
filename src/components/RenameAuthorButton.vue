<script setup lang="ts">
import { storeToRefs } from "pinia";
import { ref, watch } from "vue";

import { renameAuthor } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showSuccessToast } from "@/utils";

const props = defineProps<{ name: string }>();
const emit = defineEmits<{ (e: "renamed"): void }>();

const open = ref(false);
const busy = ref(false);
const newName = ref(props.name);

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

watch(open, (isOpen) => {
  if (isOpen) newName.value = props.name;
});

const rename = () => {
  const typed = newName.value.trim();
  if (busy.value || !isOnline.value || !typed) return;
  busy.value = true;
  return renameAuthor({ name: props.name, newName: typed })
    .then(({ books }) => {
      emit("renamed");
      open.value = false;
      showSuccessToast(toast, `Author renamed. Books updated: ${books}.`);
    })
    .catch(catchPromiseError(toast, "An error occurred while renaming the author."))
    .finally(() => (busy.value = false));
};
</script>

<template>
  <UModal
    v-model:open="open"
    :dismissible="!busy"
    :title="`Rename ${name}`"
    description="Books with the old name get the new one. This cannot be undone, but you can rename again."
  >
    <UButton
      icon="i-lucide-pencil"
      :aria-label="`Rename ${name}`"
      square
      variant="ghost"
      color="neutral"
      :disabled="!isOnline"
    />

    <template #body>
      <UInput v-model="newName" class="w-full" @keydown.enter="rename" />
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="Cancel"
          :disabled="busy"
          @click="open = false"
        />
        <UButton
          label="Rename"
          :loading="busy"
          :disabled="!isOnline || !newName.trim()"
          @click="rename"
        />
      </div>
    </template>
  </UModal>
</template>
