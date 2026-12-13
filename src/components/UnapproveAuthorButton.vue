<script setup lang="ts">
import { storeToRefs } from "pinia";

import { unapproveAuthor } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showSuccessToast } from "@/utils";

const props = defineProps<{ name: string; hasAliases: boolean }>();
const emit = defineEmits<{ (e: "unapproved"): void }>();

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const unapprove = () =>
  unapproveAuthor({ name: props.name })
    .then(() => {
      emit("unapproved");
      showSuccessToast(toast, "Author unapproved successfully!");
    })
    .catch(catchPromiseError(toast, "An error occurred while unapproving the author."));
</script>

<template>
  <UTooltip :text="hasAliases ? 'Detach merged spellings first' : 'Unapprove'">
    <span class="inline-flex">
      <UButton
        icon="i-lucide-x"
        aria-label="Unapprove author"
        square
        variant="ghost"
        color="neutral"
        loading-auto
        :disabled="!isOnline || hasAliases"
        @click="unapprove"
      />
    </span>
  </UTooltip>
</template>
