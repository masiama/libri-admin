<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import * as Sentry from "@sentry/vue";
import { type Row, type SortingState } from "@tanstack/table-core";
import { formatDate, useNow, useWakeLock } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onUnmounted, reactive, ref, useTemplateRef, watch } from "vue";

import { useColumnResize } from "@/composables/useColumnResize";
import { useCrawlJobEvents } from "@/composables/useCrawlJobEvents";
import { usePagination } from "@/composables/usePagination";
import {
  getListCrawlJobsUrl,
  triggerAllCrawls,
  triggerSourceCrawl,
} from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { useSourcesStore } from "@/stores/sources";
import { catchPromiseError, formatDuration, showErrorToast, showSuccessToast } from "@/utils";
import { CrawlJobSchema, type CrawlJob } from "@/utils/types";

const CRAWLER_START_ERROR_MESSAGE = "Failed to start crawler.";
const CRAWLERS_START_ERROR_MESSAGE = "Failed to start crawlers.";

const now = useNow();
const toast = useToast();
const { isOnline, crawlerStatus } = storeToRefs(useApiStatusStore());
const isCrawlerOnline = computed(() => isOnline.value && crawlerStatus.value === "online");
const { enabledSourceOptions } = storeToRefs(useSourcesStore());

const selectedSources = ref<string[]>([]);

const startAll = () =>
  triggerAllCrawls()
    .then(() => {
      showSuccessToast(toast, "Crawlers started successfully!");
      return refetchHistory();
    })
    .catch(catchPromiseError(toast, CRAWLERS_START_ERROR_MESSAGE));

const startOne = (source: string) =>
  triggerSourceCrawl(encodeURIComponent(source))
    .then(() => {
      showSuccessToast(toast, `Crawler started: ${source}`);
      return refetchHistory();
    })
    .catch(catchPromiseError(toast, CRAWLER_START_ERROR_MESSAGE));

const startSelected = () =>
  Promise.all(selectedSources.value.map(startOne)).then(() => {
    selectedSources.value = [];
  });

const wakeLock = reactive(useWakeLock());
const releaseWakeLock = () => {
  if (wakeLock.isSupported && wakeLock.isActive) {
    wakeLock.release().catch(catchPromiseError(toast, "Failed to release wake lock."));
  }
};
const requestWakeLock = () => {
  if (wakeLock.isSupported && !wakeLock.isActive) {
    wakeLock.request("screen").catch(catchPromiseError(toast, "Failed to acquire wake lock."));
  }
};
const syncWakeLock = () => {
  if (hasRunningJobs.value) {
    requestWakeLock();
  } else {
    releaseWakeLock();
  }
};

const sorting = ref<SortingState>([{ id: "id", desc: true }]);
const tableRef = useTemplateRef<{ $el: HTMLElement }>("table");

const {
  page,
  data,
  isFetching,
  error: historyError,
  execute: refetchHistory,
} = usePagination(getListCrawlJobsUrl, CrawlJobSchema, {
  sorting,
  scrollEl: tableRef,
});
const jobs = ref<CrawlJob[]>([]);
const hasRunningJobs = computed(() => jobs.value.some((j) => j.status === "RUNNING"));

watch(data, (newData) => {
  if (newData) {
    jobs.value = [...newData.content];
    syncWakeLock();
  }
});

watch(historyError, (error) => {
  if (error && error.name !== "AbortError") {
    showErrorToast(toast, "An error occurred while fetching crawl history.");
    Sentry.captureException(error, { tags: { context: "fetchCrawlHistory" } });
  }
});

const { onJobStarted, onJobUpdated, onJobProgress, onError } = useCrawlJobEvents();

const updateJobInList = (jobId: number, updateFn: (job: CrawlJob) => void) => {
  const job = jobs.value.find((item) => item.id === jobId);
  if (job) updateFn(job);
};

onJobStarted(() => {
  refetchHistory();
  syncWakeLock();
});
onJobUpdated((job) => {
  updateJobInList(job.id, (item) => Object.assign(item, job));
  syncWakeLock();
});
onJobProgress(({ id, ...data }) => {
  updateJobInList(id, (item) => Object.assign(item, data));
  syncWakeLock();
});
onError((error) => Sentry.captureException(error, { tags: { context: "crawlJobEvents" } }));

onUnmounted(() => releaseWakeLock());

const estimatedFinish = (job: CrawlJob) =>
  new Date(job.startedAt.getTime() + (job.estimatedDurationMs ?? 0));

const columns: TableColumn<CrawlJob>[] = [
  { id: "expand", enableResizing: false, size: 64, meta: { class: { td: "py-0" } } },
  { accessorKey: "startedAt", size: 176 },
  { accessorKey: "finishedAt", size: 176 },
  {
    id: "duration",
    header: "Duration",
    size: 176,
    meta: { class: { th: "text-center", td: "text-center" } },
  },
  { accessorKey: "sourceName", size: 160 },
  {
    accessorKey: "booksFound",
    header: "Books Found",
    size: 160,
    meta: { class: { th: "text-center", td: "text-center" } },
  },
  {
    accessorKey: "errorCount",
    header: "Errors",
    size: 120,
    meta: { class: { th: "text-center", td: "text-center" } },
  },
  {
    accessorKey: "status",
    header: "Status",
    size: 128,
    meta: { class: { th: "text-center", td: "text-center" } },
  },
  { accessorKey: "errorMessage", header: "Error", meta: { class: { td: "truncate" } } },
  { id: "actions", enableResizing: false, size: 64, meta: { class: { td: "py-0" } } },
];

const columnSizing = useColumnResize(columns, "crawler");

const expandRow = (_: Event, row: Row<CrawlJob>) =>
  row.original.errorMessage && row.toggleExpanded();
</script>

<template>
  <AppLayout>
    <template #header-controls>
      <USelect
        v-model="selectedSources"
        :items="enabledSourceOptions"
        placeholder="Select source(s)"
        class="w-56"
        :disabled="!isOnline"
        multiple
      />

      <UButton
        icon="i-lucide-play"
        :label="`Start source${selectedSources.length > 1 ? 's' : ''}`"
        class="rounded-full"
        :disabled="!isCrawlerOnline || !selectedSources.length"
        @click="startSelected"
        loading-auto
      />

      <span class="text-sm font-medium">OR</span>

      <UButton
        icon="i-lucide-layers"
        label="Start all"
        class="rounded-full"
        :disabled="!isCrawlerOnline"
        @click="startAll"
        loading-auto
      />

      <UTooltip
        v-if="wakeLock.isSupported"
        :text="wakeLock.isActive ? 'Wake Lock Active' : 'Wake Lock Inactive'"
      >
        <UIcon v-if="wakeLock.isActive" name="i-lucide-eye" class="text-primary size-5" />
        <UIcon v-else name="i-lucide-eye-off" class="text-muted size-5" />
      </UTooltip>
    </template>

    <UTable
      ref="table"
      v-model:column-sizing="columnSizing"
      :column-sizing-options="{ enableColumnResizing: true, columnResizeMode: 'onChange' }"
      sticky
      :data="jobs"
      :columns="columns"
      :loading="isFetching"
      v-model:sorting="sorting"
      :sorting-options="{ manualSorting: true }"
      @select="expandRow"
      class="h-full overscroll-none"
      :ui="{
        base: 'table-fixed border-separate border-spacing-0 w-full',
        tbody: '[&>tr]:last:[&>td]:border-b-0',
        th: 'relative bg-elevated/50 py-2',
        td: 'border-b border-default py-2',
        separator: 'h-0',
      }"
    >
      <template #startedAt-header="{ header }">
        <SortableColumnHeader :header="header" label="Started At" />
      </template>

      <template #finishedAt-header="{ header }">
        <SortableColumnHeader :header="header" label="Finished At" />
      </template>

      <template #sourceName-header="{ header }">
        <SortableColumnHeader :header="header" label="Source" />
      </template>

      <template #booksFound-header="{ header }">
        <SortableColumnHeader :header="header" label="Books Found" />
      </template>

      <template #expand-cell="{ row }">
        <UButton
          v-if="row.original.errorMessage"
          color="neutral"
          variant="ghost"
          icon="i-lucide-chevron-down"
          square
          :ui="{
            leadingIcon: [
              'transition-transform',
              row.getIsExpanded() ? 'duration-200 rotate-180' : '',
            ],
          }"
          @click="row.toggleExpanded()"
        />
      </template>

      <template #startedAt-cell="{ row }">
        {{ formatDate(row.original.startedAt, "HH:mm:ss DD.MM.YYYY") }}
      </template>

      <template #finishedAt-cell="{ row }">
        <span v-if="row.original.finishedAt">
          {{ formatDate(row.original.finishedAt, "HH:mm:ss DD.MM.YYYY") }}
        </span>
        <span
          v-else-if="row.original.status === 'RUNNING' && row.original.estimatedDurationMs"
          class="text-neutral"
          :title="estimatedFinish(row.original) > now ? 'Estimated' : 'Waiting for the last events'"
        >
          <template v-if="estimatedFinish(row.original) > now">
            {{ formatDate(estimatedFinish(row.original), "HH:mm:ss DD.MM.YYYY") }}
          </template>
          <template v-else>Finalizing…</template>
        </span>
        <UIcon v-else name="i-lucide-minus" class="text-muted mx-auto" />
      </template>

      <template #duration-cell="{ row }">
        {{ formatDuration(row.original.startedAt, row.original.finishedAt ?? now) }}
      </template>

      <template #sourceName-cell="{ row }">
        <UBadge variant="subtle" color="neutral">{{ row.getValue("sourceName") }}</UBadge>
      </template>

      <template #errorCount-cell="{ row }">
        <CrawlJobErrorsButton v-if="row.original.errorCount > 0" :job="row.original" />
        <UIcon v-else name="i-lucide-minus" class="text-muted mx-auto" />
      </template>

      <template #status-cell="{ row }">
        <CrawlJobStatus :row="row" />
      </template>

      <template #actions-cell="{ row }">
        <CrawlJobCancelButton v-if="row.original.status === 'RUNNING'" :job="row.original" />
      </template>

      <template #expanded="{ row }">
        <pre class="whitespace-pre-wrap">{{ row.getValue("errorMessage") }}</pre>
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
