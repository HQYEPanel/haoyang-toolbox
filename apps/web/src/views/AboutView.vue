<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const principles = ["1", "2", "3", "4"] as const;
</script>

<template>
  <article class="hy-about">
    <h1>{{ t("docs.about.title") }}</h1>
    <p class="hy-lead">{{ t("docs.about.lead") }}</p>
    <div class="hy-prose">
      <p>{{ t("docs.about.p1") }}</p>
      <p>{{ t("docs.about.p2") }}</p>
    </div>

    <h2>{{ t("docs.about.principlesTitle") }}</h2>
    <div class="hy-principles">
      <section v-for="n in principles" :key="n" class="hy-principle">
        <h3>{{ t(`docs.about.principle${n}Title`) }}</h3>
        <p>{{ t(`docs.about.principle${n}Body`) }}</p>
      </section>
    </div>

    <h2>{{ t("docs.about.licenseTitle") }}</h2>
    <div class="hy-prose">
      <p>{{ t("docs.about.licenseBody") }}</p>
    </div>

    <h2>{{ t("docs.about.roadmapTitle") }}</h2>
    <div class="hy-prose">
      <p>{{ t("docs.about.roadmapBody") }}</p>
    </div>

    <h2>{{ t("docs.about.contactTitle") }}</h2>
    <div class="hy-prose">
      <p>{{ t("docs.about.contactBody") }}</p>
    </div>
  </article>
</template>
