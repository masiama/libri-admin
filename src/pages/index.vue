<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import * as Sentry from "@sentry/vue";
import type { SortingState } from "@tanstack/table-core";
import { refDebounced } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";

import { useColumnResize } from "@/composables/useColumnResize";
import { usePagination } from "@/composables/usePagination";
import { deleteBooksBulk, getListBooksUrl, listSources } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { showErrorToast } from "@/utils";
import { BookSchema, type Book } from "@/utils/types";

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const search = ref("");
const debouncedFilter = refDebounced(search, 300);
const filterRef = useTemplateRef("filter");
const tableRef = useTemplateRef<{ $el: HTMLElement }>("table");

const ALL_SOURCES = "all";
const selectedSource = ref(ALL_SOURCES);
const sourceFilter = computed(() =>
  selectedSource.value === ALL_SOURCES ? undefined : selectedSource.value,
);
const sourceItems = ref([{ label: "All sources", value: ALL_SOURCES }]);

onMounted(async () => {
  try {
    const sources = await listSources();
    sourceItems.value.push(...sources.map(({ name }) => ({ label: name, value: name })));
  } catch (error) {
    showErrorToast(toast, "An error occurred while fetching sources.");
    Sentry.captureException(error, { tags: { context: "fetchSources" } });
  }
});

const verifiedFilter = ref<boolean>();

const sorting = ref<SortingState>([]);
const selectedBookIsbns = ref<string[]>([]);

const {
  page,
  data,
  isFetching,
  error: booksError,
  execute: refetchBooks,
} = usePagination(getListBooksUrl, BookSchema, {
  filter: debouncedFilter,
  source: sourceFilter,
  verified: verifiedFilter,
  sorting,
  scrollEl: tableRef,
});

watch(booksError, (error) => {
  if (error && error.name !== "AbortError") {
    showErrorToast(toast, "An error occurred while fetching books.");
    Sentry.captureException(error, { tags: { context: "fetchBooks" } });
  }
});

const booksOnPage = computed(() => data.value?.content ?? []);
const selectableBookIsbns = computed(() => booksOnPage.value.map((book) => book.isbn));
const selectedBooks = computed(() =>
  booksOnPage.value.filter((book) => selectedBookIsbns.value.includes(book.isbn)),
);
const allBooksSelected = computed(
  () =>
    selectableBookIsbns.value.length > 0 &&
    selectedBookIsbns.value.length === selectableBookIsbns.value.length,
);
const someBooksSelected = computed(
  () => selectedBookIsbns.value.length > 0 && !allBooksSelected.value,
);

const toggleAllBooks = (checked: boolean | "indeterminate") => {
  selectedBookIsbns.value = checked === true ? [...selectableBookIsbns.value] : [];
};

const toggleBook = (isbn: string, checked: boolean | "indeterminate") => {
  if (checked === true) {
    if (!selectedBookIsbns.value.includes(isbn)) {
      selectedBookIsbns.value.push(isbn);
    }
  } else {
    selectedBookIsbns.value = selectedBookIsbns.value.filter(
      (selectedIsbn) => selectedIsbn !== isbn,
    );
  }
};

const refetchBooksAndClearSelection = async () => {
  await refetchBooks();
  selectedBookIsbns.value = [];
};

watch(selectableBookIsbns, (isbns) => {
  const currentPageIsbns = new Set(isbns);
  selectedBookIsbns.value = selectedBookIsbns.value.filter((isbn) => currentPageIsbns.has(isbn));
});

defineShortcuts({ "/": () => filterRef.value?.inputRef?.focus() });

const columns: TableColumn<Book>[] = [
  { id: "select", enableResizing: false, header: "", size: 48 },
  { accessorKey: "isbn", header: "ISBN", size: 144, meta: { class: { td: "font-mono" } } },
  { accessorKey: "sourceName", size: 144 },
  { accessorKey: "title", meta: { class: { td: "truncate" } } },
  { accessorKey: "authors", header: "Authors", meta: { class: { td: "truncate" } } },
  { accessorKey: "series", header: "Series", meta: { class: { td: "truncate" } } },
  {
    accessorKey: "verified",
    header: "Verified",
    size: 128,
    meta: { class: { th: "text-center", td: "text-center" } },
  },
  { id: "actions", enableResizing: false, size: 160 },
];

const columnSizing = useColumnResize(columns, "books");
</script>

<template>
  <AppLayout>
    <template #header-controls>
      <BookUpsertSlideover @saved="refetchBooks">
        <template #default="{ onClick }">
          <UButton
            icon="i-lucide-plus"
            class="rounded-full"
            :disabled="!isOnline"
            @click="onClick"
          />
        </template>
      </BookUpsertSlideover>

      <BulkDeleteButton
        :items="selectedBooks"
        :get-key="(book) => book.isbn"
        :get-label="(book) => book.title"
        :on-delete="(isbns) => deleteBooksBulk({ isbns })"
        @deleted="refetchBooksAndClearSelection"
      />

      <VerifiedFilter v-model="verifiedFilter" />

      <USelect v-model="selectedSource" :items="sourceItems" class="w-40" :disabled="!isOnline" />

      <UInput
        ref="filter"
        v-model="search"
        class="max-w-sm"
        icon="i-lucide-search"
        placeholder="Filter books..."
        :disabled="!isOnline"
      >
        <template #trailing>
          <UKbd value="/" />
        </template>
      </UInput>
    </template>

    <UTable
      ref="table"
      v-model:column-sizing="columnSizing"
      :column-sizing-options="{ enableColumnResizing: true, columnResizeMode: 'onChange' }"
      sticky
      :data="data?.content ?? []"
      :columns="columns"
      :loading="isFetching"
      v-model:sorting="sorting"
      :sorting-options="{ manualSorting: true }"
      class="h-full overscroll-none"
      :ui="{
        base: 'table-fixed border-separate border-spacing-0 w-full',
        tbody: '[&>tr]:last:[&>td]:border-b-0',
        th: 'relative bg-elevated/50 py-2',
        td: 'border-b border-default py-2',
        separator: 'h-0',
      }"
    >
      <template #select-header>
        <UCheckbox
          :model-value="someBooksSelected ? 'indeterminate' : allBooksSelected"
          :disabled="!isOnline || !booksOnPage.length"
          aria-label="Select all books on page"
          @update:model-value="toggleAllBooks"
        />
      </template>

      <template #sourceName-header="{ header }">
        <SortableColumnHeader :header="header" label="Source" />
      </template>

      <template #title-header="{ header }">
        <SortableColumnHeader :header="header" label="Title" />
      </template>

      <template #select-cell="{ row }">
        <UCheckbox
          :model-value="selectedBookIsbns.includes(row.original.isbn)"
          :disabled="!isOnline"
          @update:model-value="toggleBook(row.original.isbn, $event)"
        />
      </template>

      <template #sourceName-cell="{ row }">
        <UBadge variant="subtle" color="neutral">{{ row.getValue("sourceName") }}</UBadge>
      </template>

      <template #authors-cell="{ row }">
        {{ row.original.authors.join(", ") }}
      </template>

      <template #series-cell="{ row }">
        {{ [row.original.series, row.original.seriesIndex].filter((v) => v != null).join(" #") }}
      </template>

      <template #verified-cell="{ row }">
        <UBadge
          v-if="row.original.verified"
          color="success"
          variant="subtle"
          icon="i-lucide-check"
          square
        />
        <UBadge v-else color="error" variant="subtle" icon="i-lucide-x" square />
      </template>

      <template #actions-cell="{ row }">
        <BooksActionsCell :book="row.original" @refetchBooks="refetchBooksAndClearSelection" />
      </template>
    </UTable>

    <template #footer-controls>
      <UPagination
        v-if="data && data.page.totalElements > data.page.size"
        v-model:page="page"
        :total="data.page.totalElements"
        :items-per-page="data.page.size"
        :disabled="!isOnline"
      />
    </template>
  </AppLayout>
</template>
