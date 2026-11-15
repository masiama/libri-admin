<script setup lang="ts">
import { SignInButton } from "@clerk/vue";
import { useRoute } from "vue-router";

const route = useRoute();
const denied = route.query.denied === "1";
const redirectPath = (route.query.redirect as string) || "/";
</script>

<template>
  <AppLayout>
    <UPageHero
      title="Libri Admin"
      description="Sign in to manage books, monitor active crawlers, and review status."
    >
      <template #links>
        <UAlert
          v-if="denied"
          color="error"
          variant="subtle"
          title="No access"
          description="Your account has no admin or editor role. Ask the owner to set one."
          class="max-w-md"
        />
        <SignInButton mode="modal" :fallback-redirect-url="redirectPath">
          <UButton label="Sign In to Dashboard" size="xl" />
        </SignInButton>
      </template>
    </UPageHero>
  </AppLayout>
</template>
