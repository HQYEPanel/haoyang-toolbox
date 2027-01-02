/**
 * MongoDB 查询命令生成（纯本地）：把 JSON 形式的过滤条件、投影、排序、更新与管道，
 * 拼成可直接粘贴到 mongosh 的 db.<collection>.xxx(...) 命令。
 */

export type MongoOperation = "find" | "findOne" | "countDocuments" | "updateMany" | "deleteMany" | "aggregate";

export const MONGO_OPERATIONS: MongoOperation[] = [
  "find",
  "findOne",
  "countDocuments",
  "updateMany",
  "deleteMany",
  "aggregate",
];

export interface MongoQueryInput {
  operation: MongoOperation;
  collection: string;
  /** JSON 对象文本（留空等于 {}） */
  filter?: string;
  projection?: string;
  sort?: string;
  limit?: string;
  skip?: string;
  /** updateMany 的更新文档 */
  update?: string;
  /** aggregate 的管道数组 */
  pipeline?: string;
}

export type MongoQueryError =
  | "collection"
  | "invalid-filter"
  | "invalid-projection"
  | "invalid-sort"
  | "invalid-limit"
  | "invalid-skip"
  | "invalid-update"
  | "invalid-pipeline"
  | "too-large";

export interface MongoQueryResult {
  ok: boolean;
  command: string;
  error?: MongoQueryError;
}

export const MONGO_QUERY_MAX_INPUT = 100_000;

type ParseResult = { ok: true; value: unknown } | { ok: false };

function parseJsonField(text: string | undefined): ParseResult {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return { ok: true, value: undefined };
  if (trimmed.length > MONGO_QUERY_MAX_INPUT) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false };
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseCount(text: string | undefined): number | null | undefined {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return undefined;
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) return null;
  return value;
}

/** 生成 mongosh 命令；校验失败返回对应错误码。 */
export function buildMongoCommand(input: MongoQueryInput): MongoQueryResult {
  const operation = input.operation;
  if (!MONGO_OPERATIONS.includes(operation)) return { ok: false, command: "", error: "collection" };
  const collection = (input.collection ?? "").trim();
  if (!/^[A-Za-z_][A-Za-z0-9_.-]{0,119}$/.test(collection)) {
    return { ok: false, command: "", error: "collection" };
  }

  const fail = (error: MongoQueryError): MongoQueryResult => ({ ok: false, command: "", error });

  // filter（find / findOne / countDocuments / updateMany / deleteMany 共用；留空为 {}）
  let filterJson = "{}";
  const filterParsed = parseJsonField(input.filter);
  if (!filterParsed.ok) return fail("invalid-filter");
  if (filterParsed.value !== undefined) {
    if (!isPlainObject(filterParsed.value)) return fail("invalid-filter");
    filterJson = JSON.stringify(filterParsed.value);
  }

  const objectField = (text: string | undefined, error: MongoQueryError): { ok: true; json: string | undefined } | { ok: false } => {
    const parsed = parseJsonField(text);
    if (!parsed.ok) return { ok: false };
    if (parsed.value === undefined) return { ok: true, json: undefined };
    if (!isPlainObject(parsed.value)) return { ok: false };
    void error;
    return { ok: true, json: JSON.stringify(parsed.value) };
  };

  if (operation === "aggregate") {
    const parsed = parseJsonField(input.pipeline);
    if (!parsed.ok) return fail("invalid-pipeline");
    if (!Array.isArray(parsed.value)) return fail("invalid-pipeline");
    return { ok: true, command: `db.${collection}.aggregate(${JSON.stringify(parsed.value)})` };
  }

  if (operation === "updateMany") {
    const update = objectField(input.update, "invalid-update");
    if (!update.ok || update.json === undefined) return fail("invalid-update");
    return { ok: true, command: `db.${collection}.updateMany(${filterJson}, ${update.json})` };
  }

  if (operation === "deleteMany") {
    return { ok: true, command: `db.${collection}.deleteMany(${filterJson})` };
  }

  if (operation === "countDocuments") {
    return { ok: true, command: `db.${collection}.countDocuments(${filterJson})` };
  }

  const projection = objectField(input.projection, "invalid-projection");
  if (!projection.ok) return fail("invalid-projection");

  if (operation === "findOne") {
    const args = projection.json ? `${filterJson}, ${projection.json}` : filterJson;
    return { ok: true, command: `db.${collection}.findOne(${args})` };
  }

  if (operation === "find") {
    let command = projection.json
      ? `db.${collection}.find(${filterJson}, ${projection.json})`
      : `db.${collection}.find(${filterJson})`;
    const sort = objectField(input.sort, "invalid-sort");
    if (!sort.ok) return fail("invalid-sort");
    if (sort.json) command += `.sort(${sort.json})`;
    const skip = parseCount(input.skip);
    if (skip === null) return fail("invalid-skip");
    if (skip !== undefined && skip > 0) command += `.skip(${skip})`;
    const limit = parseCount(input.limit);
    if (limit === null) return fail("invalid-limit");
    if (limit !== undefined && limit > 0) command += `.limit(${limit})`;
    return { ok: true, command };
  }

  return fail("collection");
}
