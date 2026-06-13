<script setup lang="ts">
const { loggedIn, ready, fetch: refreshSession } = useUserSession();

onMounted(async () => {
  if (!loggedIn.value) {
    await refreshSession();
  }
});
</script>

<template>
  <div v-if="!ready" class="flex h-screen items-center justify-center bg-gray-100 text-gray-500">
    Loading session…
  </div>
  <div v-else-if="loggedIn" class="flex h-screen overflow-hidden bg-gray-100">
    <!-- Sidebar -->
    <AppSidebar />

    <!-- Main content -->
    <div class="flex flex-1 flex-col overflow-hidden">
      <!-- Header -->
      <AppHeader />

      <!-- Page content -->
      <main class="flex-1 overflow-auto">
        <div class="mx-auto max-w-7xl px-3 py-3 text-sm sm:px-6 sm:py-5 sm:text-base">
          <slot />
        </div>
      </main>
    </div>
  </div>
  <div v-else class="flex h-screen items-center justify-center bg-gray-100 text-gray-500">
    Redirecting…
  </div>
</template>
