/**
 * JSON 树形视图在线编辑的纯函数模型：解析校验、路径寻址、不可变更新、类型转换与可见行扁平化。
 * 所有更新函数都不修改入参，返回新的根值（未变化的子树按引用共享）。
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonPath = Array<string | number>;
export type JsonNodeKind = "object" | "array" | "string" | "number" | "boolean" | "null";
export type JsonTreeError = "empty" | "invalid" | "too-large" | "too-many-nodes";

export const JSON_TREE_MAX_BYTES = 200 * 1024;
export const JSON_TREE_MAX_NODES = 5000;
export const JSON_TREE_MAX_UNDO = 50;

export function isPlainObject(value: unknown): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function nodeKind(value: JsonValue): JsonNodeKind {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (isPlainObject(value)) return "object";
  return typeof value as "string" | "number" | "boolean";
}

export function childCountOf(value: JsonValue): number {
  if (Array.isArray(value)) return value.length;
  if (isPlainObject(value)) return Object.keys(value).length;
  return 0;
}

export function countNodes(value: JsonValue): number {
  let count = 0;
  const stack: JsonValue[] = [value];
  while (stack.length > 0) {
    const current = stack.pop()!;
    count += 1;
    if (Array.isArray(current)) {
      for (const item of current) stack.push(item);
    } else if (isPlainObject(current)) {
      for (const key of Object.keys(current)) stack.push(current[key]!);
    }
  }
  return count;
}

export type JsonTreeParseResult = { ok: true; value: JsonValue } | { ok: false; error: JsonTreeError };

export function parseJsonTree(input: string): JsonTreeParseResult {
  if (!input.trim()) return { ok: false, error: "empty" };
  if (new TextEncoder().encode(input).length > JSON_TREE_MAX_BYTES) {
    return { ok: false, error: "too-large" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return { ok: false, error: "invalid" };
  }
  const value = parsed as JsonValue;
  if (countNodes(value) > JSON_TREE_MAX_NODES) return { ok: false, error: "too-many-nodes" };
  return { ok: true, value };
}

export function pathKey(path: JsonPath): string {
  return JSON.stringify(path);
}

export function formatJson(value: JsonValue): string {
  return JSON.stringify(value, null, 2);
}

export function getAtPath(root: JsonValue, path: JsonPath): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of path) {
    if (Array.isArray(current)) {
      if (typeof key !== "number") return undefined;
      current = current[key];
    } else if (isPlainObject(current)) {
      if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(current, key)) {
        return undefined;
      }
      current = current[key];
    } else {
      return undefined;
    }
    if (current === undefined) return undefined;
  }
  return current;
}

/** 替换指定路径的值（路径为空时替换根），返回新根；路径无效时原样返回 */
export function setValueAtPath(root: JsonValue, path: JsonPath, value: JsonValue): JsonValue {
  if (path.length === 0) return value;
  const head = path[0]!;
  const rest = path.slice(1);
  if (Array.isArray(root)) {
    if (typeof head !== "number" || !Number.isInteger(head) || head < 0 || head >= root.length) {
      return root;
    }
    const current = root[head]!;
    const updated = setValueAtPath(current, rest, value);
    if (updated === current) return root;
    const next = root.slice();
    next[head] = updated;
    return next;
  }
  if (isPlainObject(root) && typeof head === "string" && Object.prototype.hasOwnProperty.call(root, head)) {
    const current = root[head]!;
    const updated = setValueAtPath(current, rest, value);
    if (updated === current) return root;
    return { ...root, [head]: updated };
  }
  return root;
}

/** 删除指定路径的节点（对象键或数组元素），返回新根；根节点不可删除（原样返回） */
export function removeAtPath(root: JsonValue, path: JsonPath): JsonValue {
  if (path.length === 0) return root;
  const head = path[0]!;
  const rest = path.slice(1);
  if (Array.isArray(root)) {
    if (typeof head !== "number" || !Number.isInteger(head) || head < 0 || head >= root.length) {
      return root;
    }
    if (rest.length === 0) {
      const next = root.slice();
      next.splice(head, 1);
      return next;
    }
    const current = root[head]!;
    const updated = removeAtPath(current, rest);
    if (updated === current) return root;
    const next = root.slice();
    next[head] = updated;
    return next;
  }
  if (isPlainObject(root) && typeof head === "string" && Object.prototype.hasOwnProperty.call(root, head)) {
    if (rest.length === 0) {
      const next: Record<string, JsonValue> = { ...root };
      delete next[head];
      return next;
    }
    const current = root[head]!;
    const updated = removeAtPath(current, rest);
    if (updated === current) return root;
    return { ...root, [head]: updated };
  }
  return root;
}

export type RenameKeyResult =
  | { ok: true; root: JsonValue }
  | { ok: false; reason: "empty" | "duplicate" | "missing" };

/** 重命名对象键（保持原键顺序）；空名、重名或找不到父对象时返回失败原因 */
export function renameKeyAtPath(
  root: JsonValue,
  parentPath: JsonPath,
  oldKey: string,
  rawNewKey: string
): RenameKeyResult {
  const newKey = rawNewKey.trim();
  if (!newKey) return { ok: false, reason: "empty" };
  const parent = getAtPath(root, parentPath);
  if (!isPlainObject(parent)) return { ok: false, reason: "missing" };
  if (!Object.prototype.hasOwnProperty.call(parent, oldKey)) return { ok: false, reason: "missing" };
  if (newKey === oldKey) return { ok: true, root };
  if (Object.prototype.hasOwnProperty.call(parent, newKey)) return { ok: false, reason: "duplicate" };
  const next: Record<string, JsonValue> = {};
  for (const key of Object.keys(parent)) next[key === oldKey ? newKey : key] = parent[key]!;
  return { ok: true, root: parentPath.length === 0 ? next : setValueAtPath(root, parentPath, next) };
}

/** 在对象/数组末尾追加子项：数组追加空字符串元素；对象追加唯一的 newKey / newKey2 …（值为空字符串） */
export function appendChildAtPath(root: JsonValue, path: JsonPath, baseKey = "newKey"): JsonValue {
  const target = getAtPath(root, path);
  if (Array.isArray(target)) {
    return setValueAtPath(root, path, [...target, ""]);
  }
  if (isPlainObject(target)) {
    let key = baseKey;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(target, key)) {
      key = `${baseKey}${suffix}`;
      suffix += 1;
    }
    return setValueAtPath(root, path, { ...target, [key]: "" });
  }
  return root;
}

/** 移动数组元素（delta = -1 / 1），越界时原样返回 */
export function moveArrayItem(root: JsonValue, arrayPath: JsonPath, index: number, delta: -1 | 1): JsonValue {
  const target = getAtPath(root, arrayPath);
  if (!Array.isArray(target)) return root;
  const to = index + delta;
  if (!Number.isInteger(index) || index < 0 || index >= target.length || to < 0 || to >= target.length) {
    return root;
  }
  const next = target.slice();
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item!);
  return setValueAtPath(root, arrayPath, next);
}

/** 把任意 JSON 值转换为目标节点类型（无法解析的数字取 0，对象/数组转标量时丢弃子结构） */
export function convertToType(value: JsonValue, type: JsonNodeKind): JsonValue {
  switch (type) {
    case "string":
      if (typeof value === "string") return value;
      if (value === null) return "";
      if (typeof value === "object") return JSON.stringify(value);
      return String(value);
    case "number": {
      if (typeof value === "number") return value;
      if (typeof value === "boolean") return value ? 1 : 0;
      if (value === null) return 0;
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed) return 0;
        const parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : 0;
      }
      return 0;
    }
    case "boolean":
      if (typeof value === "boolean") return value;
      if (value === null) return false;
      if (typeof value === "number") return value !== 0;
      if (typeof value === "string") {
        const lowered = value.trim().toLowerCase();
        return !(lowered === "" || lowered === "false" || lowered === "0");
      }
      return Array.isArray(value) ? value.length > 0 : Object.keys(value).length > 0;
    case "null":
      return null;
    case "object":
      return isPlainObject(value) ? value : {};
    case "array":
      return Array.isArray(value) ? value : [];
    default:
      return value;
  }
}

export function setNodeTypeAtPath(root: JsonValue, path: JsonPath, type: JsonNodeKind): JsonValue {
  const current = getAtPath(root, path);
  if (current === undefined) return root;
  return setValueAtPath(root, path, convertToType(current, type));
}

export type EditValueResult = { ok: true; value: JsonValue } | { ok: false };

/** 把行内编辑框的文本按节点当前类型解析为值；数字/布尔输入无效时返回失败 */
export function valueFromInput(current: JsonValue, raw: string): EditValueResult {
  const kind = nodeKind(current);
  if (kind === "string") return { ok: true, value: raw };
  if (kind === "number") {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: false };
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? { ok: true, value: parsed } : { ok: false };
  }
  if (kind === "boolean") {
    const lowered = raw.trim().toLowerCase();
    if (lowered === "true") return { ok: true, value: true };
    if (lowered === "false") return { ok: true, value: false };
    return { ok: false };
  }
  return { ok: true, value: current };
}

export interface TreeRow {
  path: JsonPath;
  /** 对象键名；数组元素或根为 null */
  keyName: string | null;
  /** 数组索引；对象子项或根为 null */
  index: number | null;
  value: JsonValue;
  kind: JsonNodeKind;
  depth: number;
  parentKind: "root" | "object" | "array";
  childCount: number;
  /** 同一父容器下的子项总数（用于数组上移/下移按钮的禁用判断） */
  siblingCount: number;
  /** 容器是否有子项且处于展开状态 */
  expanded: boolean;
}

/** 按展开集合把树摊平成可见行（根行始终在首位） */
export function flattenTree(root: JsonValue, expanded: ReadonlySet<string>): TreeRow[] {
  const rows: TreeRow[] = [];
  const rootKind = nodeKind(root);
  const rootChildren = childCountOf(root);
  const rootExpanded = rootChildren > 0 && expanded.has(pathKey([]));
  rows.push({
    path: [],
    keyName: null,
    index: null,
    value: root,
    kind: rootKind,
    depth: 0,
    parentKind: "root",
    childCount: rootChildren,
    siblingCount: 0,
    expanded: rootExpanded,
  });

  interface Pending {
    path: JsonPath;
    keyName: string | null;
    index: number | null;
    value: JsonValue;
    depth: number;
    parentKind: "object" | "array";
    siblingCount: number;
  }
  const stack: Pending[] = [];
  const pushChildren = (
    container: JsonValue,
    parentPath: JsonPath,
    depth: number,
    parentKind: "object" | "array"
  ): void => {
    if (Array.isArray(container)) {
      const count = container.length;
      for (let i = count - 1; i >= 0; i -= 1) {
        stack.push({
          path: [...parentPath, i],
          keyName: null,
          index: i,
          value: container[i]!,
          depth,
          parentKind,
          siblingCount: count,
        });
      }
    } else if (isPlainObject(container)) {
      const keys = Object.keys(container);
      const count = keys.length;
      for (let i = count - 1; i >= 0; i -= 1) {
        const key = keys[i]!;
        stack.push({
          path: [...parentPath, key],
          keyName: key,
          index: null,
          value: container[key]!,
          depth,
          parentKind,
          siblingCount: count,
        });
      }
    }
  };

  if (rootExpanded) pushChildren(root, [], 1, rootKind === "array" ? "array" : "object");
  while (stack.length > 0) {
    const item = stack.pop()!;
    const kind = nodeKind(item.value);
    const childCount = childCountOf(item.value);
    const isExpanded = childCount > 0 && expanded.has(pathKey(item.path));
    rows.push({ ...item, kind, childCount, expanded: isExpanded });
    if (isExpanded) {
      pushChildren(item.value, item.path, item.depth + 1, kind === "array" ? "array" : "object");
    }
  }
  return rows;
}

/** 默认展开到 maxDepth 层（默认 2：根与一级容器展开，可见到二级节点） */
export function defaultExpanded(root: JsonValue, maxDepth = 2): Set<string> {
  const result = new Set<string>();
  const stack: Array<{ value: JsonValue; path: JsonPath; depth: number }> = [{ value: root, path: [], depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop()!;
    if (item.depth >= maxDepth) continue;
    const children = childCountOf(item.value);
    if (children === 0) continue;
    result.add(pathKey(item.path));
    if (Array.isArray(item.value)) {
      item.value.forEach((child, i) => stack.push({ value: child, path: [...item.path, i], depth: item.depth + 1 }));
    } else if (isPlainObject(item.value)) {
      for (const key of Object.keys(item.value)) {
        stack.push({ value: item.value[key]!, path: [...item.path, key], depth: item.depth + 1 });
      }
    }
  }
  return result;
}

/** 键名重命名后同步更新展开集合中的路径前缀 */
export function rekeyExpanded(expanded: ReadonlySet<string>, oldPath: JsonPath, newPath: JsonPath): Set<string> {
  const result = new Set<string>();
  for (const raw of expanded) {
    let path: unknown;
    try {
      path = JSON.parse(raw);
    } catch {
      continue;
    }
    if (
      Array.isArray(path) &&
      path.length >= oldPath.length &&
      oldPath.every((part, index) => path[index] === part)
    ) {
      result.add(pathKey([...newPath, ...(path.slice(oldPath.length) as JsonPath)]));
    } else {
      result.add(raw);
    }
  }
  return result;
}
