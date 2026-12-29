<script setup lang="ts">
defineProps<{
  name: string;
  description: string;
  categoryLabel: string;
  statusLabel?: string;
  planned?: boolean;
  favorited?: boolean;
  favoriteLabel?: string;
  unfavoriteLabel?: string;
}>();

const emit = defineEmits<{
  (e: "select"): void;
  (e: "toggleFavorite"): void;
}>();
</script>

<template>
  <div class="hy-card-wrap">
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
    <button
      v-if="!planned && favoriteLabel && unfavoriteLabel"
      type="button"
      class="hy-card__fav"
      :class="{ 'is-active': favorited }"
      :aria-pressed="favorited ? 'true' : 'false'"
      :aria-label="favorited ? unfavoriteLabel : favoriteLabel"
      :title="favorited ? unfavoriteLabel : favoriteLabel"
      @click="emit('toggleFavorite')"
    >
      <span aria-hidden="true">{{ favorited ? "★" : "☆" }}</span>
    </button>
  </div>
</template>
