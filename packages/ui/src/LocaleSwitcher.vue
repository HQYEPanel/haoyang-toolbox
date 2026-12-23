<script setup lang="ts">
defineProps<{
  modelValue: string;
  options: { value: string; label: string }[];
  label?: string;
}>();

const emit = defineEmits<{ (e: "update:modelValue", value: string): void }>();

function onChange(event: Event): void {
  emit("update:modelValue", (event.target as HTMLSelectElement).value);
}
</script>

<template>
  <label class="hy-locale">
    <span class="hy-sr-only">{{ label }}</span>
    <select :value="modelValue" @change="onChange">
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
  </label>
</template>
