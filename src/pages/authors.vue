<script setup lang="ts">
import * as Sentry from "@sentry/vue";
import { refDebounced } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, ref, watch } from "vue";

import { usePagination } from "@/composables/usePagination";
import { getListApprovedAuthorsUrl, getListUnapprovedAuthorsUrl } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { showErrorToast } from "@/utils";
import { ApprovedAuthorSchema, UnapprovedAuthorSchema } from "@/utils/types";

const SIZE = 50;

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

const selected = ref(new Map<string, number>());
const mergeOpen = ref(false);
const mergeTarget = ref<string | null>(null);
const selectedNames = computed(() => [...selected.value].map(([name, count]) => ({ name, count })));

const onMerged = () => {
  selected.value.clear();
  refetch();
};

const onApproved = (name: string) => {
  selected.value.delete(name);
  refetch();
};

const toggle = (name: string, count: number) => {
  if (!selected.value.delete(name)) selected.value.set(name, count);
};

const openMerge = (target: string | null) => {
  mergeTarget.value = target;
  mergeOpen.value = true;
};

const unapprovedSearch = ref("");
const approvedSearch = ref("");

const unapproved = usePagination(getListUnapprovedAuthorsUrl, UnapprovedAuthorSchema, {
  filter: refDebounced(unapprovedSearch, 300),
  size: SIZE,
});
const approved = usePagination(getListApprovedAuthorsUrl, ApprovedAuthorSchema, {
  filter: refDebounced(approvedSearch, 300),
  size: SIZE,
});

const refetch = () => {
  unapproved.execute();
  approved.execute();
};

watch([unapproved.error, approved.error], ([unapprovedError, approvedError]) => {
  const error = unapprovedError ?? approvedError;
  if (error && error.name !== "AbortError") {
    showErrorToast(toast, "An error occurred while fetching authors.");
    Sentry.captureException(error, { tags: { context: "fetchAuthors" } });
  }
});
</script>

<template>
  <AppLayout>
    <div class="divide-default grid h-full grid-cols-2 divide-x">
      <AuthorsPane
        v-model:search="unapprovedSearch"
        v-model:page="unapproved.page.value"
        title="Unapproved"
        placeholder="Filter unapproved authors..."
        :data="unapproved.data.value"
        :loading="unapproved.isFetching.value"
        :disabled="!isOnline"
      >
        <template #banner>
          <div
            v-if="selected.size"
            class="border-default flex items-center gap-3 border-b px-4 py-2"
          >
            <span class="text-sm">{{ selected.size }} selected</span>
            <UButton
              class="ml-auto"
              size="sm"
              label="Clear"
              color="neutral"
              variant="ghost"
              @click="selected.clear()"
            />
            <UButton size="sm" label="Merge…" :disabled="!isOnline" @click="openMerge(null)" />
          </div>
        </template>
        <li
          v-for="author in unapproved.data.value?.content"
          :key="author.name"
          class="flex items-center gap-3 px-4 py-2"
        >
          <UCheckbox
            :model-value="selected.has(author.name)"
            :aria-label="`Select ${author.name}`"
            @update:model-value="toggle(author.name, author.count)"
          />
          <span class="min-w-0 truncate">{{ author.name }}</span>
          <UBadge class="ml-auto" variant="subtle" color="neutral">{{ author.count }}</UBadge>
          <ApproveAuthorButton :name="author.name" @approved="onApproved(author.name)" />
        </li>
      </AuthorsPane>

      <AuthorsPane
        v-model:search="approvedSearch"
        v-model:page="approved.page.value"
        title="Approved"
        placeholder="Filter approved authors..."
        :data="approved.data.value"
        :loading="approved.isFetching.value"
        :disabled="!isOnline"
      >
        <li
          v-for="author in approved.data.value?.content"
          :key="author.name"
          class="flex items-center gap-3 px-4 py-2"
        >
          <div class="min-w-0">
            <div class="truncate">{{ author.name }}</div>
            <ul v-if="author.aliases.length" class="text-muted flex flex-wrap gap-x-3 text-sm">
              <li v-for="alias in author.aliases" :key="alias" class="flex items-center gap-1">
                {{ alias }}
                <DetachAuthorAliasButton :name="alias" @detached="refetch" />
              </li>
            </ul>
          </div>
          <UBadge class="ml-auto" variant="subtle" color="neutral">{{ author.count }}</UBadge>
          <UButton
            icon="i-lucide-git-merge"
            :aria-label="`Merge selected into ${author.name}`"
            :title="`Merge selected into ${author.name}`"
            square
            variant="ghost"
            color="neutral"
            :disabled="!isOnline || !selected.size"
            @click="openMerge(author.name)"
          />
          <RenameAuthorButton :name="author.name" @renamed="refetch" />
          <UnapproveAuthorButton
            :name="author.name"
            :has-aliases="author.aliases.length > 0"
            @unapproved="refetch"
          />
        </li>
      </AuthorsPane>
    </div>
    <MergeAuthorsDialog
      v-model:open="mergeOpen"
      :names="selectedNames"
      :target="mergeTarget"
      @merged="onMerged"
    />
  </AppLayout>
</template>
