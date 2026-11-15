import "./assets/main.css";
import { clerkPlugin, useAuth, useClerk, useUser } from "@clerk/vue";
import ui from "@nuxt/ui/vue-plugin";
import * as Sentry from "@sentry/vue";
import { until } from "@vueuse/core";
import { createPinia } from "pinia";
import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import { routes } from "vue-router/auto-routes";

import App from "./App.vue";
import { getRole } from "./composables/useIsAdmin.ts";
import { env } from "./config.ts";

const PUBLISHABLE_KEY = env.clerkPublishableKey;

if (!PUBLISHABLE_KEY) {
  throw new Error("Add your Clerk Publishable Key to the .env file");
}

const router = createRouter({
  history: createWebHistory(),
  routes,
});

const ADMIN_ONLY_PATHS = ["/crawler", "/purgatory"];

router.beforeEach(async (to, _from) => {
  const { isSignedIn, isLoaded } = useAuth();
  const { user, isLoaded: userLoaded } = useUser();
  const clerk = useClerk();
  await until(isLoaded).toBe(true);

  if (!isSignedIn.value) {
    return to.path === "/login" ? undefined : { path: "/login", query: { redirect: to.fullPath } };
  }

  await until(userLoaded).toBe(true);
  const role = getRole(user.value);

  if (!role) {
    await clerk.value?.signOut();
    return { path: "/login", query: { denied: "1" } };
  }

  if (to.path === "/login") return { path: "/" };
  if (role !== "admin" && ADMIN_ONLY_PATHS.includes(to.path)) return { path: "/" };
});

const app = createApp(App);

Sentry.init({
  app,
  dsn: env.sentryDsn,
  dataCollection: { userInfo: false },
  integrations: [Sentry.browserTracingIntegration({ router })],
  tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
  tracePropagationTargets: ["localhost"],
  enabled: process.env.NODE_ENV === "production",
});

const pinia = createPinia();

pinia.use(({ store }) => {
  store.$onAction(({ name, onError }) => {
    onError((error) => {
      Sentry.withScope((scope) => {
        scope.setTag("store", store.$id);
        scope.setTag("action", name);
        scope.setContext("store_state", store.$state);
        Sentry.captureException(error);
      });
    });
  });
});

app
  .use(ui)
  .use(pinia)
  .use(clerkPlugin, {
    publishableKey: PUBLISHABLE_KEY,
    appearance: { elements: { footerAction: { display: "none" } } },
  })
  .use(router)
  .mount("#app");
