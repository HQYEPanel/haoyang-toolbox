import { describe, expect, it } from "vitest";
import { buildMongoCommand } from "./mongo-query";

describe("buildMongoCommand", () => {
  it("find 支持过滤、投影、排序、跳过与限制，并压缩 JSON", () => {
    const r = buildMongoCommand({
      operation: "find",
      collection: "users",
      filter: '{ "status": "active", "age": { "$gte": 18 } }',
      projection: '{"password": 0}',
      sort: '{"age": -1}',
      skip: "10",
      limit: "5",
    });
    expect(r).toEqual({
      ok: true,
      command:
        'db.users.find({"status":"active","age":{"$gte":18}}, {"password":0}).sort({"age":-1}).skip(10).limit(5)',
    });
  });

  it("find 留空过滤等于 {}，limit 0 与 skip 0 省略", () => {
    expect(buildMongoCommand({ operation: "find", collection: "logs" })).toEqual({
      ok: true,
      command: "db.logs.find({})",
    });
    expect(
      buildMongoCommand({ operation: "find", collection: "logs", filter: "  ", sort: "", limit: "0", skip: "0" })
    ).toEqual({ ok: true, command: "db.logs.find({})" });
  });

  it("findOne / countDocuments / deleteMany / updateMany / aggregate", () => {
    expect(
      buildMongoCommand({ operation: "findOne", collection: "users", filter: '{"_id": 1}', projection: '{"name": 1}' })
    ).toEqual({ ok: true, command: 'db.users.findOne({"_id":1}, {"name":1})' });
    expect(buildMongoCommand({ operation: "findOne", collection: "users" })).toEqual({
      ok: true,
      command: "db.users.findOne({})",
    });
    expect(
      buildMongoCommand({ operation: "countDocuments", collection: "orders", filter: '{"paid": true}' })
    ).toEqual({ ok: true, command: 'db.orders.countDocuments({"paid":true})' });
    expect(buildMongoCommand({ operation: "deleteMany", collection: "sessions", filter: '{"expired": true}' })).toEqual({
      ok: true,
      command: 'db.sessions.deleteMany({"expired":true})',
    });
    expect(
      buildMongoCommand({
        operation: "updateMany",
        collection: "users",
        filter: '{"status": "new"}',
        update: '{"$set": {"status": "active"}}',
      })
    ).toEqual({
      ok: true,
      command: 'db.users.updateMany({"status":"new"}, {"$set":{"status":"active"}})',
    });
    expect(
      buildMongoCommand({
        operation: "aggregate",
        collection: "orders",
        pipeline: '[{"$match": {"paid": true}}, {"$group": {"_id": "$item", "total": {"$sum": 1}}}]',
      })
    ).toEqual({
      ok: true,
      command:
        'db.orders.aggregate([{"$match":{"paid":true}},{"$group":{"_id":"$item","total":{"$sum":1}}}])',
    });
  });

  it("集合名与各字段校验返回对应错误码", () => {
    const base = { operation: "find" as const, collection: "users" };
    expect(buildMongoCommand({ ...base, collection: "" })).toMatchObject({ ok: false, error: "collection" });
    expect(buildMongoCommand({ ...base, collection: "a b" })).toMatchObject({ ok: false, error: "collection" });
    expect(buildMongoCommand({ ...base, collection: "x;drop()" })).toMatchObject({ ok: false, error: "collection" });
    expect(buildMongoCommand({ ...base, collection: "1abc" })).toMatchObject({ ok: false, error: "collection" });
    expect(buildMongoCommand({ ...base, filter: "{bad" })).toMatchObject({ ok: false, error: "invalid-filter" });
    expect(buildMongoCommand({ ...base, filter: "[1,2]" })).toMatchObject({ ok: false, error: "invalid-filter" });
    expect(buildMongoCommand({ ...base, filter: "123" })).toMatchObject({ ok: false, error: "invalid-filter" });
    expect(buildMongoCommand({ ...base, projection: "[]" })).toMatchObject({ ok: false, error: "invalid-projection" });
    expect(buildMongoCommand({ ...base, sort: "bad" })).toMatchObject({ ok: false, error: "invalid-sort" });
    expect(buildMongoCommand({ ...base, limit: "-1" })).toMatchObject({ ok: false, error: "invalid-limit" });
    expect(buildMongoCommand({ ...base, limit: "1.5" })).toMatchObject({ ok: false, error: "invalid-limit" });
    expect(buildMongoCommand({ ...base, skip: "abc" })).toMatchObject({ ok: false, error: "invalid-skip" });
    expect(
      buildMongoCommand({ operation: "updateMany", collection: "users", update: "[]" })
    ).toMatchObject({ ok: false, error: "invalid-update" });
    expect(
      buildMongoCommand({ operation: "updateMany", collection: "users" })
    ).toMatchObject({ ok: false, error: "invalid-update" });
    expect(
      buildMongoCommand({ operation: "aggregate", collection: "users", pipeline: "{}" })
    ).toMatchObject({ ok: false, error: "invalid-pipeline" });
    expect(buildMongoCommand({ ...base, filter: " ".repeat(10) + "1".repeat(100_001) })).toMatchObject({
      ok: false,
      error: "invalid-filter",
    });
  });
});
