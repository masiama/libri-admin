<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, ref, watch } from "vue";

import { mergeAuthors } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showSuccessToast } from "@/utils";

const props = defineProps<{
  names: { name: string; count: number }[];
  target: string | null;
}>();
const emit = defineEmits<{ (e: "merged"): void }>();
const open = defineModel<boolean>("open", { required: true });

const typed = ref("");
const shown = ref<typeof props.names>([]);
const busy = ref(false);

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const target = computed(() => props.target ?? typed.value.trim());

watch(open, (isOpen) => {
  if (!isOpen) return;
  shown.value = [...props.names].sort((a, b) => b.count - a.count);
  typed.value = shown.value[0]?.name ?? "";
});

const merge = () => {
  if (busy.value || !isOnline.value || !target.value) return;
  busy.value = true;
  return mergeAuthors({ target: target.value, names: shown.value.map(({ name }) => name) })
    .then(({ books }) => {
      emit("merged");
      open.value = false;
      showSuccessToast(toast, `Authors merged. ${books} books updated.`);
    })
    .catch(catchPromiseError(toast, "An error occurred while merging the authors."))
    .finally(() => (busy.value = false));
};
</script>

<template>
  <UModal
    v-model:open="open"
    :dismissible="!busy"
    :title="props.target ? `Merge into ${props.target}?` : 'Merge authors'"
    :description="`Spellings: ${shown.length}. Books to change: about ${shown.reduce((sum, { count }) => sum + count, 0)}.`"
  >
    <template #body>
      <ul class="text-muted mb-4 max-h-40 overflow-y-auto text-sm">
        <li v-for="author in shown" :key="author.name" class="flex gap-2">
          <span class="min-w-0 truncate">{{ author.name }}</span>
          <span class="ml-auto">{{ author.count }}</span>
        </li>
      </ul>
      <template v-if="!props.target">
        <UInput v-model="typed" class="w-full" placeholder="Correct name" @keydown.enter="merge" />
        <div class="mt-2 flex flex-wrap gap-2">
          <UButton
            v-for="author in shown"
            :key="author.name"
            :label="author.name"
            size="xs"
            color="neutral"
            variant="subtle"
            @click="typed = author.name"
          />
        </div>
      </template>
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
        <UButton label="Merge" :loading="busy" :disabled="!isOnline || !target" @click="merge" />
      </div>
    </template>
  </UModal>
</template>
