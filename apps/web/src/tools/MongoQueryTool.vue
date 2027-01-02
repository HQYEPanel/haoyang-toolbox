<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { buildMongoCommand, MONGO_OPERATIONS, type MongoOperation } from "@haoyang/dev-tools";

const { t } = useI18n();

const SAMPLE_FILTER = '{"status": "active", "age": {"$gte": 18}}';
const SAMPLE_PROJECTION = '{"password": 0}';
const SAMPLE_SORT = '{"createdAt": -1}';
const SAMPLE_UPDATE = '{"$set": {"status": "archived"}}';
const SAMPLE_PIPELINE =
  '[{"$match": {"status": "active"}}, {"$group": {"_id": "$category", "total": {"$sum": 1}}}]';

const op = ref<MongoOperation>("find");
const collection = ref("users");
const filter = ref(SAMPLE_FILTER);
const projection = ref(SAMPLE_PROJECTION);
const sort = ref(SAMPLE_SORT);
const skip = ref("0");
const limit = ref("20");
const update = ref(SAMPLE_UPDATE);
const pipeline = ref(SAMPLE_PIPELINE);

const result = computed(() =>
  buildMongoCommand({
    operation: op.value,
    collection: collection.value,
    filter: filter.value,
    projection: projection.value,
    sort: sort.value,
    skip: skip.value,
    limit: limit.value,
    update: update.value,
    pipeline: pipeline.value,
  })
);

const errorText = computed(() => {
  if (result.value.ok) return "";
  switch (result.value.error) {
    case "collection":
      return t("tools.mongo-query.errors.collection");
    case "invalid-filter":
      return t("tools.mongo-query.errors.filter");
    case "invalid-projection":
      return t("tools.mongo-query.errors.projection");
    case "invalid-sort":
      return t("tools.mongo-query.errors.sort");
    case "invalid-limit":
      return t("tools.mongo-query.errors.limit");
    case "invalid-skip":
      return t("tools.mongo-query.errors.skip");
    case "invalid-update":
      return t("tools.mongo-query.errors.update");
    case "invalid-pipeline":
      return t("tools.mongo-query.errors.pipeline");
    default:
      return t("tools.mongo-query.errors.generic");
  }
});

const usesFilter = computed(() => op.value !== "aggregate");
const usesProjection = computed(() => op.value === "find" || op.value === "findOne");
const usesSort = computed(() => op.value === "find");
const usesUpdate = computed(() => op.value === "updateMany");
const usesPipeline = computed(() => op.value === "aggregate");

function fillSample(): void {
  collection.value = "users";
  filter.value = SAMPLE_FILTER;
  projection.value = SAMPLE_PROJECTION;
  sort.value = SAMPLE_SORT;
  skip.value = "0";
  limit.value = "20";
  update.value = SAMPLE_UPDATE;
  pipeline.value = SAMPLE_PIPELINE;
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.mongo-query.title") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" id="mq-sample" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
        </div>
      </div>

      <div class="hy-chips mq-ops" role="group" :aria-label="t('tools.mongo-query.opLabel')">
        <button
          v-for="item in MONGO_OPERATIONS"
          :id="`mq-op-${item}`"
          :key="item"
          type="button"
          class="hy-chip hy-chip--btn"
          :class="{ 'hy-chip--active': op === item }"
          :aria-pressed="op === item"
          @click="op = item"
        >
          {{ t(`tools.mongo-query.ops.${item}`) }}
        </button>
      </div>

      <div class="hy-field hy-field--plain">
        <label for="mq-collection">{{ t("tools.mongo-query.collection") }}</label>
        <input
          id="mq-collection"
          v-model="collection"
          class="hy-input hy-code"
          type="text"
          spellcheck="false"
          autocomplete="off"
          :placeholder="t('tools.mongo-query.collectionPlaceholder')"
        />
      </div>

      <div v-if="usesFilter" class="hy-field hy-field--plain">
        <label for="mq-filter">{{ t("tools.mongo-query.filter") }}</label>
        <textarea
          id="mq-filter"
          v-model="filter"
          class="hy-textarea mq-short"
          spellcheck="false"
          :placeholder="t('tools.mongo-query.filterPlaceholder')"
        />
      </div>

      <div v-if="usesProjection" class="hy-field hy-field--plain">
        <label for="mq-projection">{{ t("tools.mongo-query.projection") }}</label>
        <textarea
          id="mq-projection"
          v-model="projection"
          class="hy-textarea mq-short"
          spellcheck="false"
          :placeholder="t('tools.mongo-query.projectionPlaceholder')"
        />
      </div>

      <div v-if="usesSort" class="hy-field hy-field--plain">
        <label for="mq-sort">{{ t("tools.mongo-query.sort") }}</label>
        <textarea
          id="mq-sort"
          v-model="sort"
          class="hy-textarea mq-short"
          spellcheck="false"
          :placeholder="t('tools.mongo-query.sortPlaceholder')"
        />
      </div>

      <div v-if="usesSort" class="mq-row">
        <div class="hy-field hy-field--plain">
          <label for="mq-skip">{{ t("tools.mongo-query.skip") }}</label>
          <input id="mq-skip" v-model="skip" class="hy-input" type="text" inputmode="numeric" spellcheck="false" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="mq-limit">{{ t("tools.mongo-query.limit") }}</label>
          <input id="mq-limit" v-model="limit" class="hy-input" type="text" inputmode="numeric" spellcheck="false" autocomplete="off" />
        </div>
      </div>

      <div v-if="usesUpdate" class="hy-field hy-field--plain">
        <label for="mq-update">{{ t("tools.mongo-query.update") }}</label>
        <textarea
          id="mq-update"
          v-model="update"
          class="hy-textarea mq-short"
          spellcheck="false"
          :placeholder="t('tools.mongo-query.updatePlaceholder')"
        />
      </div>

      <div v-if="usesPipeline" class="hy-field hy-field--plain">
        <label for="mq-pipeline">{{ t("tools.mongo-query.pipeline") }}</label>
        <textarea
          id="mq-pipeline"
          v-model="pipeline"
          class="hy-textarea mq-short"
          spellcheck="false"
          :placeholder="t('tools.mongo-query.pipelinePlaceholder')"
        />
      </div>

      <p class="hy-note">{{ t("tools.mongo-query.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="result.command"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <p v-if="errorText" class="hy-error" role="alert" id="mq-error">{{ errorText }}</p>
      <template v-else>
        <pre id="mq-output" class="hy-code mq-output">{{ result.command }}</pre>
        <p class="hy-note">{{ t("tools.mongo-query.outputNote") }}</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.mq-ops {
  gap: 8px;
  margin-bottom: 14px;
}
.mq-short {
  min-height: 86px;
}
.mq-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.mq-output {
  margin: 0;
  padding: 14px 16px;
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 13px;
  line-height: 1.65;
}
</style>
