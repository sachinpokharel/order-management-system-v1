<script setup lang="ts">
const { settings } = useSettings();

useHead({
  titleTemplate: (titleChunk) => {
    return titleChunk ? `${titleChunk} - ${settings.value?.businessName || 'OMS'}` : settings.value?.businessName || 'OMS';
  }
});
</script>

<template>
  <div class="min-h-screen bg-background">
    <NuxtRouteAnnouncer />
    <UiToastContainer>
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </UiToastContainer>
  </div>
</template>
