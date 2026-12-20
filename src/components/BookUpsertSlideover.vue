<script setup lang="ts">
import type { FormSubmitEvent } from "@nuxt/ui";
import { storeToRefs } from "pinia";
import { computed, ref, useId, watch } from "vue";
import { onBeforeRouteLeave, useRouter, type RouteLocationNormalized } from "vue-router";

import { customFetch } from "@/api/mutator";
import { getCreateBookUrl, getUpdateBookUrl } from "@/generated/api/endpoints";
import type { BookDTO } from "@/generated/api/models";
import { useApiStatusStore } from "@/stores/apiStatus";
import { catchPromiseError, showErrorToast, showSuccessToast } from "@/utils";
import { cloneBook, createEmptyBook } from "@/utils/book";
import type { Book, BookImages, RemovableSide } from "@/utils/types";

const props = defineProps<{ book?: Book }>();
const emit = defineEmits<{ (e: "saved"): Promise<void> }>();

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const formId = useId();
const submitting = ref(false);
const formBook = ref<Book>();
const formBookImages = ref<BookImages>({});
const formRemovedImages = ref<RemovableSide[]>([]);
const verifiedIntent = ref<boolean | null>(null);

const verifyButton = computed(() =>
  formBook.value?.verified
    ? { label: "Save & revoke", color: "error" as const }
    : { label: "Save & verify", color: "success" as const },
);

const isEditMode = computed(() => !!props.book);
const isSubmitDisabled = computed(() => !isEditMode.value && !formBookImages.value.front);
const slideoverTitle = computed(() => (isEditMode.value ? "Edit Book" : "Add Book"));
const submitSuccessMessage = computed(() =>
  isEditMode.value ? "Book updated successfully!" : "Book created successfully!",
);
const submitErrorMessage = computed(() =>
  isEditMode.value
    ? "An error occurred while updating the book."
    : "An error occurred while creating the book.",
);

watch(formBook, () => {
  formBookImages.value = {};
  formRemovedImages.value = [];
});

const initialSnapshot = ref("");
const discardOpen = ref(false);

const isDirty = computed(
  () =>
    JSON.stringify(formBook.value) !== initialSnapshot.value ||
    !!Object.keys(formBookImages.value).length ||
    !!formRemovedImages.value.length,
);

const openForm = () => {
  formBook.value = props.book ? cloneBook(props.book) : createEmptyBook();
  initialSnapshot.value = JSON.stringify(formBook.value);
};

const onOpenChange = (open: boolean) => {
  if (open || submitting.value) return;
  if (isDirty.value) discardOpen.value = true;
  else formBook.value = undefined;
};

const router = useRouter();
let pendingRoute: RouteLocationNormalized | null = null;

onBeforeRouteLeave((to) => {
  if (!formBook.value || submitting.value || !isDirty.value) return;
  pendingRoute = to;
  discardOpen.value = true;
  return false;
});

watch(discardOpen, (open) => {
  if (!open) pendingRoute = null;
});

const discard = () => {
  discardOpen.value = false;
  formBook.value = undefined;
  if (pendingRoute) router.push(pendingRoute);
  pendingRoute = null;
};

const onSubmit = (event: FormSubmitEvent<Book>) => {
  if (!isEditMode.value && !formBookImages.value.front) {
    showErrorToast(toast, "Cover image is required when creating a book.");
    return;
  }

  submitting.value = true;
  const formData = new FormData();

  const book = { ...event.data, verified: verifiedIntent.value };
  formData.append("book", new Blob([JSON.stringify(book)], { type: "application/json" }));

  const { front, back, spine } = formBookImages.value;
  if (front) formData.append("file", front);
  if (back) formData.append("back", back);
  if (spine) formData.append("spine", spine);

  const url = isEditMode.value
    ? getUpdateBookUrl(props.book!.isbn, { removeImages: formRemovedImages.value })
    : getCreateBookUrl();
  const method = isEditMode.value ? "PUT" : "POST";

  customFetch<BookDTO>(url, { method, body: formData })
    .then(() => emit("saved"))
    .then(() => {
      formBook.value = undefined;
      showSuccessToast(toast, submitSuccessMessage.value);
    })
    .catch(catchPromiseError(toast, submitErrorMessage.value))
    .finally(() => (submitting.value = false));
};
</script>

<template>
  <USlideover :open="!!formBook" @update:open="onOpenChange">
    <slot @click="openForm" />

    <template #title>{{ slideoverTitle }}</template>

    <template #body>
      <BookEditForm
        v-if="formBook"
        v-model:book="formBook"
        v-model:book-images="formBookImages"
        v-model:removed-images="formRemovedImages"
        :form-id="formId"
        :saved-isbn="props.book?.isbn"
        :image-required="!isEditMode"
        @submit="onSubmit"
      />
      <UModal
        v-model:open="discardOpen"
        title="Discard changes?"
        description="You have unsaved changes. If you close now, they will be lost."
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              label="Keep editing"
              @click="discardOpen = false"
            />
            <UButton color="error" label="Discard" @click="discard" />
          </div>
        </template>
      </UModal>
    </template>

    <template #footer>
      <div class="flex gap-2">
        <UButton
          type="submit"
          :form="formId"
          :loading="submitting"
          :disabled="isSubmitDisabled || !isOnline"
          label="Save"
          @click="verifiedIntent = null"
        />
        <UButton
          type="submit"
          :form="formId"
          :color="verifyButton.color"
          variant="soft"
          :loading="submitting"
          :disabled="isSubmitDisabled || !isOnline"
          :label="verifyButton.label"
          @click="verifiedIntent = !formBook?.verified"
        />
      </div>
    </template>
  </USlideover>
</template>
