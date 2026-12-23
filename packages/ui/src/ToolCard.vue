<script setup lang="ts">
defineProps<{
  name: string;
  description: string;
  categoryLabel: string;
  statusLabel?: string;
  planned?: boolean;
}>();

const emit = defineEmits<{ (e: "select"): void }>();
</script>

<template>
  <button
    type="button"
    class="hy-card"
    :class="{ 'is-planned': planned }"
    :disabled="planned"
    @click="emit('select')"
  >
    <span class="hy-card__top">
      <span class="hy-chip">{{ categoryLabel }}</span>
      <span v-if="statusLabel" class="hy-chip hy-chip--ghost">{{ statusLabel }}</span>
    </span>
    <span class="hy-card__name">{{ name }}</span>
    <span class="hy-card__desc">{{ description }}</span>
    <span v-if="!planned" class="hy-card__arrow" aria-hidden="true">→</span>
  </button>
</template>
