<script setup lang="ts">
import * as Sentry from "@sentry/vue";
import { refDebounced } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { ref, watch } from "vue";

import { usePagination } from "@/composables/usePagination";
import { getListApprovedAuthorsUrl, getListUnapprovedAuthorsUrl } from "@/generated/api/endpoints";
import { useApiStatusStore } from "@/stores/apiStatus";
import { showErrorToast } from "@/utils";
import { ApprovedAuthorSchema, UnapprovedAuthorSchema } from "@/utils/types";

const SIZE = 50;

const toast = useToast();
const { isOnline } = storeToRefs(useApiStatusStore());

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

const refetchAll = () => {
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
        <li
          v-for="author in unapproved.data.value?.content"
          :key="author.name"
          class="flex items-center gap-3 px-4 py-2"
        >
          <span class="min-w-0 truncate">{{ author.name }}</span>
          <UBadge class="ml-auto" variant="subtle" color="neutral">{{ author.count }}</UBadge>
          <ApproveAuthorButton :name="author.name" @approved="refetchAll" />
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
            <div v-if="author.aliases.length" class="text-muted truncate text-sm">
              {{ author.aliases.join(", ") }}
            </div>
          </div>
          <UBadge class="ml-auto" variant="subtle" color="neutral">{{ author.count }}</UBadge>
          <UnapproveAuthorButton
            :name="author.name"
            :has-aliases="author.aliases.length > 0"
            @unapproved="refetchAll"
          />
        </li>
      </AuthorsPane>
    </div>
  </AppLayout>
</template>
