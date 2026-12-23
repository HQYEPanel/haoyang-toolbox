<script setup lang="ts">
import { computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { chmodOctal, chmodSymbolic, octalToChmod, type RwBits } from "@haoyang/file-tools";

const { t } = useI18n();

const groups = reactive<{ id: "user" | "group" | "other"; bits: RwBits }[]>([
  { id: "user", bits: { r: true, w: true, x: true } },
  { id: "group", bits: { r: true, w: false, x: true } },
  { id: "other", bits: { r: true, w: false, x: true } },
]);

const octal = computed(() => chmodOctal(groups[0].bits, groups[1].bits, groups[2].bits));
const symbolic = computed(() => chmodSymbolic(groups[0].bits, groups[1].bits, groups[2].bits));

function onOctal(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  if (!/^[0-7]{3}$/.test(raw)) return;
  const parsed = octalToChmod(raw);
  groups[0].bits = parsed.user;
  groups[1].bits = parsed.group;
  groups[2].bits = parsed.other;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <table class="hy-table">
        <thead>
          <tr>
            <th>{{ t("common.tool.input") }}</th>
            <th>{{ t("tools.chmod.r") }}</th>
            <th>{{ t("tools.chmod.w") }}</th>
            <th>{{ t("tools.chmod.x") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in groups" :key="g.id">
            <td>{{ t(`tools.chmod.${g.id}`) }}</td>
            <td><input :data-bit="`${g.id}-r`" v-model="g.bits.r" type="checkbox" /></td>
            <td><input :data-bit="`${g.id}-w`" v-model="g.bits.w" type="checkbox" /></td>
            <td><input :data-bit="`${g.id}-x`" v-model="g.bits.x" type="checkbox" /></td>
          </tr>
        </tbody>
      </table>
      <div class="hy-field hy-field--plain">
        <label for="chmod-octal">{{ t("tools.chmod.octal") }}</label>
        <input id="chmod-octal" class="hy-input" type="text" inputmode="numeric" :value="octal" @input="onOctal" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <dt>{{ t("tools.chmod.octal") }}</dt>
        <dd class="hy-code">{{ octal }}</dd>
        <dt>{{ t("tools.chmod.symbolic") }}</dt>
        <dd class="hy-code">{{ symbolic }}</dd>
      </dl>
    </section>
  </div>
</template>
