<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatIsoDate, parseIsoDate, shiftDays, type ShiftKind } from "@haoyang/life-tools";

const { t } = useI18n();

const start = ref(formatIsoDate(new Date()));
const pattern = ref<ShiftKind[]>(["work", "work", "rest"]);

const parsed = computed(() => {
  const date = parseIsoDate(start.value);
  if (!date) return { rows: null, error: t("tools.shift.invalid") };
  try {
    return { rows: shiftDays(date, pattern.value, 14), error: "" };
  } catch {
    return { rows: null, error: t("tools.shift.invalid") };
  }
});

function toggle(index: number): void {
  pattern.value = pattern.value.map((item, i) => (i === index ? (item === "work" ? "rest" : "work") : item));
}

function addDay(): void {
  if (pattern.value.length < 8) pattern.value = [...pattern.value, "work"];
}

function removeDay(): void {
  if (pattern.value.length > 1) pattern.value = pattern.value.slice(0, -1);
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shift.hint") }}</p>
      <div class="shift-top">
        <div class="hy-field hy-field--plain">
          <label for="shift-start">{{ t("tools.shift.start") }}</label>
          <input id="shift-start" v-model="start" class="hy-input" type="date" />
        </div>
        <div class="shift-pattern">
          <span class="shift-label">{{ t("tools.shift.pattern") }}</span>
          <div class="shift-chips">
            <button
              v-for="(kind, index) in pattern"
              :key="`${index}-${kind}`"
              type="button"
              class="hy-btn shift-chip"
              :class="kind === 'work' ? 'shift-chip--work' : 'shift-chip--rest'"
              @click="toggle(index)"
            >
              {{ kind === "work" ? t("tools.shift.work") : t("tools.shift.rest") }}
            </button>
            <button type="button" class="hy-btn hy-btn--ghost" @click="addDay">+</button>
            <button type="button" class="hy-btn hy-btn--ghost" @click="removeDay">−</button>
          </div>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <div v-else-if="parsed.rows" class="shift-grid">
        <div
          v-for="row in parsed.rows"
          :key="row.date.toISOString()"
          class="shift-cell"
          :class="row.kind === 'work' ? 'shift-cell--work' : 'shift-cell--rest'"
        >
          <span class="shift-dow">{{ t(`tools.shift.d${row.date.getDay()}`) }}</span>
          <span class="shift-date hy-code">{{ formatIsoDate(row.date).slice(5) }}</span>
          <span class="shift-kind">{{ row.kind === "work" ? t("tools.shift.work") : t("tools.shift.rest") }}</span>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.shift-top {
  display: grid;
  grid-template-columns: minmax(160px, 220px) 1fr;
  gap: 14px;
  align-items: start;
}
.shift-label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--hy-muted);
}
.shift-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.shift-chip {
  min-width: 44px;
  justify-content: center;
}
.shift-chip--work {
  border-color: var(--hy-accent);
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}
.shift-chip--rest {
  color: var(--hy-muted);
}
.shift-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}
.shift-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 6px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  font-size: 12px;
  text-align: center;
}
.shift-cell--work {
  border-color: var(--hy-accent);
  background: var(--hy-accent-soft);
  color: var(--hy-accent-strong);
}
.shift-cell--rest {
  background: var(--hy-surface-2);
  color: var(--hy-muted);
}
.shift-dow {
  font-weight: 600;
}
.shift-date {
  font-size: 11px;
}
@media (max-width: 640px) {
  .shift-top {
    grid-template-columns: 1fr;
  }
  .shift-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
