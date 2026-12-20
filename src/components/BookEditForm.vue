<script setup lang="ts">
import type { FormSubmitEvent } from "@nuxt/ui";
import { watchDebounced } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { nextTick, ref, watch } from "vue";

import {
  listAuthorSuggestions,
  listSeriesSuggestions,
} from "@/generated/api/endpoints/admin-book-controller/admin-book-controller";
import { getAuthorAlias } from "@/generated/api/endpoints/author-controller/author-controller";
import type { ListSeriesSuggestionsParams, SuggestionDTO } from "@/generated/api/models";
import { useSourcesStore } from "@/stores/sources";
import { createObjectUrl, showErrorToast } from "@/utils";
import { getBookImageUrl } from "@/utils/book";
import { splitIsbns, tidyBarcodes } from "@/utils/isbn";
import {
  BarcodeSchema,
  BookSchema,
  type Book,
  type BookImages,
  type RemovableSide,
} from "@/utils/types";

const book = defineModel<Book>("book", { required: true });
const bookImages = defineModel<BookImages>("bookImages", { required: true });
const removedImages = defineModel<RemovableSide[]>("removedImages", { required: true });

const props = defineProps<{ formId: string; savedIsbn?: string; imageRequired?: boolean }>();
const emit = defineEmits<{ (e: "submit", event: FormSubmitEvent<Book>): void }>();

const { sourceOptions } = storeToRefs(useSourcesStore());

const sides = [
  { side: "front", label: "Cover" },
  { side: "back", label: "Back" },
  { side: "spine", label: "Spine" },
] as const;

const toast = useToast();
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"];

// UFileUpload has no drop zone under the preview and refuses Firefox's file-less URL drags, so take those here.
const allowDrag = (event: DragEvent) => {
  const dt = event.dataTransfer!;
  const hasFiles = dt.types.includes("Files");
  if (!hasFiles && !dt.types.includes("text/uri-list")) return false;
  if (hasFiles && (event.target as Element).closest("[data-slot=base]")) return false;
  event.preventDefault();
  event.stopPropagation();
  dt.dropEffect = "copy";
  return true;
};

const dropImage = async (side: keyof BookImages, event: DragEvent) => {
  if (!allowDrag(event) || !event.dataTransfer) return;
  try {
    const dropped = event.dataTransfer.files[0];
    if (dropped) {
      if (!ACCEPTED_TYPES.includes(dropped.type)) throw new Error(dropped.type || "unknown type");
      bookImages.value[side] = dropped;
      return;
    }
    const url = event.dataTransfer.getData("URL");
    if (!url) return;
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: ACCEPTED_TYPES.join(",") } });
    } catch {
      throw new Error("the site blocks downloads. Save the image and drop the file instead");
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    if (!ACCEPTED_TYPES.includes(blob.type)) throw new Error(blob.type || "unknown type");
    bookImages.value[side] = new File([blob], url.split("?")[0]?.split("/").pop() || "image", {
      type: blob.type,
    });
  } catch (e) {
    showErrorToast(toast, `Could not load dropped image: ${(e as Error).message}`);
  }
};

const failedSides = ref(new Set<string>());

const imageUrl = (side: keyof BookImages) => {
  const file = bookImages.value[side];
  if (file) return createObjectUrl(file);
  if (removedImages.value.includes(side as RemovableSide)) return undefined;
  const isbn = props.savedIsbn ?? book.value.isbn;
  if (failedSides.value.has(side) || !isbn) return undefined;
  return getBookImageUrl({ ...book.value, isbn }, side);
};

watch(
  () => [book.value.isbn, bookImages.value],
  () => failedSides.value.clear(),
  { deep: true },
);

const toggleRemoved = (side: RemovableSide) => {
  removedImages.value = removedImages.value.includes(side)
    ? removedImages.value.filter((s) => s !== side)
    : [...removedImages.value, side];
};

const useSuggestions = <T extends SuggestionDTO>(
  list: (params: ListSeriesSuggestionsParams) => Promise<T[]>,
) => {
  const search = ref("");
  const items = ref<T[]>([]);
  let latest = 0;
  watchDebounced(
    search,
    async (q) => {
      const id = ++latest;
      const found = await list({ q, limit: 10 }).catch(() => []);
      if (id === latest) items.value = found;
    },
    { debounce: 250, immediate: true },
  );
  return { search, items };
};

const { search: authorSearch, items: authorSuggestions } = useSuggestions(listAuthorSuggestions);
const { search: seriesSearch, items: seriesSuggestions } = useSuggestions(listSeriesSuggestions);

const setSeries = (input: string | null) => {
  seriesSearch.value = "";
  book.value.series = input?.trim() || null;
  if (!book.value.series) book.value.seriesIndex = null;
};

const seriesOpen = ref(false);
const createSeries = (input: string) => {
  setSeries(input);
  seriesOpen.value = false;
};

const addAuthor = (input: string) => {
  authorSearch.value = "";
  const name = input.trim();
  if (name && !book.value.authors.includes(name))
    book.value.authors = [...book.value.authors, name];
};

const approvedFor = ref<Record<string, string>>({});
const checkedAuthors = new Set<string>();
watch(
  () => book.value.authors,
  (authors) =>
    authors
      .filter((name) => !checkedAuthors.has(name))
      .forEach((name) => {
        checkedAuthors.add(name);
        getAuthorAlias({ name })
          .then(({ approved }) => {
            if (approved) approvedFor.value[name] = approved;
          })
          .catch(() => checkedAuthors.delete(name));
      }),
  { immediate: true },
);
const useApproved = (name: string, approved: string) => {
  book.value.authors = [
    ...new Set(book.value.authors.map((author) => (author === name ? approved : author))),
  ];
};

const removeBarcode = (index: number) => {
  book.value.barcodes = book.value.barcodes.filter((_, i) => i !== index);
};

const tidy = () => {
  book.value.barcodes = tidyBarcodes(book.value.isbn, book.value.barcodes);
};

const onIsbnBlur = () => {
  const [main = "", ...extras] = splitIsbns(book.value.isbn);
  book.value.isbn = main;
  if (extras.length) book.value.barcodes.push({ type: "isbn", value: extras.join(",") });
  tidy();
};

const tidyUnlessButton = (event: FocusEvent) => {
  if ((event.relatedTarget as HTMLElement | null)?.tagName !== "BUTTON") tidy();
};

const onBarcodeTypeBlur = (index: number, event: FocusEvent) => {
  const barcode = book.value.barcodes[index]!;
  barcode.type = barcode.type.trim().toLowerCase();
  tidyUnlessButton(event);
};

const onSubmit = (event: FormSubmitEvent<Book>) => {
  book.value.barcodes.forEach((barcode) => (barcode.type = barcode.type.trim().toLowerCase()));
  onIsbnBlur();
  emit("submit", { ...event, data: { ...event.data, ...book.value } });
};

const onError = async () => {
  await nextTick();
  const invalid = document
    .getElementById(props.formId)
    ?.querySelector<HTMLElement>("[aria-invalid=true]");
  invalid?.focus();
};

const addBarcode = () => {
  book.value.barcodes.push({ type: "", value: "" });
};
</script>

<template>
  <UForm
    :id="formId"
    :schema="BookSchema"
    :state="book"
    class="space-y-4"
    @submit="onSubmit"
    @error="onError"
  >
    <UFormField
      v-for="{ side, label } in sides"
      :key="side"
      :label="label"
      :required="side === 'front' && imageRequired"
    >
      <div
        @dragenter.capture="allowDrag"
        @dragover.capture="allowDrag"
        @drop.capture="dropImage(side, $event)"
      >
        <UFileUpload
          v-slot="{ open }"
          v-model="bookImages[side]"
          :accept="ACCEPTED_TYPES.join(',')"
          :label="`Drop ${label.toLowerCase()} image here`"
          icon="i-lucide-image"
          class="h-50"
        >
          <UCard v-if="imageUrl(side)" :ui="{ body: 'sm:p-2 p-2 h-full' }" class="h-full">
            <img
              :src="imageUrl(side)"
              :alt="`Book ${label}`"
              class="h-full w-full cursor-pointer object-contain"
              @click="open()"
              @error="failedSides.add(side)"
            />
          </UCard>
        </UFileUpload>
      </div>
      <template v-if="side !== 'front' && props.savedIsbn && !bookImages[side]">
        <UButton
          v-if="removedImages.includes(side)"
          color="neutral"
          variant="subtle"
          size="xs"
          icon="i-lucide-undo-2"
          label="Undo remove (the image is deleted when you save)"
          class="mt-2"
          @click="toggleRemoved(side)"
        />
        <UButton
          v-else-if="imageUrl(side)"
          color="neutral"
          variant="subtle"
          size="xs"
          icon="i-lucide-trash"
          label="Remove image"
          class="mt-2"
          @click="toggleRemoved(side)"
        />
      </template>
    </UFormField>

    <UFormField label="ISBN" name="isbn" required>
      <UInput v-model="book.isbn" class="w-full" @blur="onIsbnBlur" />
    </UFormField>

    <UFormField label="Title" name="title" required>
      <UInput v-model="book.title" class="w-full" />
    </UFormField>

    <UFormField label="Authors" name="authors">
      <UInputMenu
        v-model="book.authors"
        v-model:search-term="authorSearch"
        :items="authorSuggestions"
        value-key="name"
        label-key="name"
        multiple
        create-item="always"
        ignore-filter
        class="w-full"
        @create="addAuthor"
      >
        <template #item-label="{ item }">
          {{ item.name }}
          <span class="text-muted">({{ item.count }})</span>
        </template>
      </UInputMenu>
      <template v-for="name in book.authors" :key="name">
        <p
          v-if="approvedFor[name]"
          role="status"
          class="text-warning mt-1 flex items-center gap-2 text-sm"
        >
          «{{ name }}» is a merged spelling.
          <UButton
            size="xs"
            color="warning"
            variant="subtle"
            :label="`Use «${approvedFor[name]}»`"
            @click="useApproved(name, approvedFor[name])"
          />
        </p>
      </template>
    </UFormField>

    <div class="flex gap-4">
      <UFormField label="Series" name="series" class="flex-1">
        <UInputMenu
          :model-value="book.series"
          v-model:search-term="seriesSearch"
          v-model:open="seriesOpen"
          :items="seriesSuggestions"
          value-key="name"
          label-key="name"
          create-item="always"
          ignore-filter
          clear
          class="w-full"
          @update:model-value="setSeries"
          @create="createSeries"
          @clear="setSeries(null)"
        >
          <template #item-label="{ item }">
            {{ item.name }}
            <span class="text-muted">({{ item.count }})</span>
          </template>
        </UInputMenu>
      </UFormField>

      <UFormField label="Volume" name="seriesIndex" class="w-32">
        <UInputNumber
          :model-value="book.seriesIndex"
          :min="0"
          :max="9999.9"
          :step="1"
          :step-snapping="false"
          :format-options="{ maximumFractionDigits: 1 }"
          :disabled="!book.series"
          @update:model-value="book.seriesIndex = $event ?? null"
        />
      </UFormField>
    </div>

    <UFormField label="URL" name="url" required>
      <UInput v-model="book.url" class="w-full" />
    </UFormField>

    <UFormField label="Source" name="sourceName" required>
      <USelect v-model="book.sourceName" :items="sourceOptions" class="w-full" />
    </UFormField>

    <UFormField label="Barcodes" name="barcodes">
      <div class="mb-4 flex flex-col gap-y-2" v-if="book.barcodes.length">
        <UForm
          v-for="(barcode, index) in book.barcodes"
          :key="index"
          :name="`barcodes.${index}`"
          :schema="BarcodeSchema"
          nested
        >
          <template #default="{ errors }">
            <UFormField
              required
              :error="errors.length ? errors.map((e) => e.message).join(', ') : false"
              :ui="{ error: 'm-1' }"
            >
              <UFieldGroup>
                <UInput
                  v-model="barcode.type"
                  placeholder="Type"
                  @blur="onBarcodeTypeBlur(index, $event)"
                />
                <UInput v-model="barcode.value" placeholder="Value" @blur="tidyUnlessButton" />
                <UButton
                  color="neutral"
                  variant="subtle"
                  icon="i-lucide-trash"
                  @click="() => removeBarcode(index)"
                />
              </UFieldGroup>
            </UFormField>
          </template>
        </UForm>
      </div>
      <UButton
        color="primary"
        variant="outline"
        @click="addBarcode"
        label="Add Barcode"
        icon="i-lucide-plus"
      />
    </UFormField>
  </UForm>
</template>
