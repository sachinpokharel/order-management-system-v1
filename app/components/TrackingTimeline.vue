<script setup lang="ts">
export interface TrackingLogEntry {
  status: string;
  message?: string | null;
  eventAt?: Date | string | null;
  source?: string | null;
  actor?: { id: string; name: string } | null;
}

defineProps<{
  logs: TrackingLogEntry[];
}>();

function actorLabel(log: TrackingLogEntry): string | null {
  if (log.actor?.name) return `By ${log.actor.name}`;
  if (log.source === 'ncm' || log.source === 'webhook') return 'By NCM';
  return null;
}
</script>

<template>
  <div class="space-y-3 sm:space-y-4">
    <div
      v-for="(log, i) in logs"
      :key="i"
      class="flex gap-3"
    >
      <div class="flex flex-col items-center">
        <div class="h-3 w-3 rounded-full bg-primary-500" />
        <div v-if="i < logs.length - 1" class="w-px flex-1 bg-gray-200 min-h-[2rem]" />
      </div>
      <div class="pb-4">
        <p class="text-xs font-medium text-gray-900 capitalize sm:text-sm">{{ log.status.replace('_', ' ') }}</p>
        <p v-if="log.message" class="text-xs text-gray-500 sm:text-sm">{{ log.message }}</p>
        <p v-if="log.eventAt || actorLabel(log)" class="mt-1 text-[11px] text-gray-400 sm:text-xs">
          <span v-if="log.eventAt">{{ new Date(log.eventAt).toLocaleString() }}</span>
          <span v-if="actorLabel(log)" :class="{ 'ml-2': log.eventAt }">
            · {{ actorLabel(log) }}
          </span>
        </p>
      </div>
    </div>
    <p v-if="!logs?.length" class="text-sm text-gray-500">No tracking events yet.</p>
  </div>
</template>
