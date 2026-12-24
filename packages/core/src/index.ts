export type LocaleCode = "zh-CN" | "zh-TW" | "en-US";

export type ToolCategory =
  | "text"
  | "image"
  | "file"
  | "life"
  | "science"
  | "seo"
  | "ai"
  | "media"
  | "culture"
  | "desktop";

export type ToolStatus = "stable" | "beta" | "planned";

/** 工具元信息：与界面语言无关，名称与描述存放在 @haoyang/locales 的 tools.<id>.name/description。 */
export interface ToolMeta {
  id: string;
  category: ToolCategory;
  status: ToolStatus;
  /** 中文标签，用于搜索与检索 */
  tags: string[];
  /** 中英文关键词与拼音缩写，用于搜索 */
  keywords: string[];
  /** 首次加入的版本 */
  addedIn?: string;
}

export interface ToolDefinition<I = unknown, O = unknown> {
  meta: ToolMeta;
  run: (input: I) => O | Promise<O>;
}

export function defineTool<I, O>(def: ToolDefinition<I, O>): ToolDefinition<I, O> {
  return def;
}

export interface RegistrySearchOptions {
  /** 追加到搜索文本里的内容（通常是当前语言的工具名/描述） */
  extraText?: (id: string) => string[];
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition<never, unknown>>();

  register(...defs: ToolDefinition<never, unknown>[]): this {
    for (const def of defs) {
      if (this.tools.has(def.meta.id)) {
        throw new Error(`工具已注册: ${def.meta.id}`);
      }
      this.tools.set(def.meta.id, def);
    }
    return this;
  }

  get(id: string): ToolDefinition<never, unknown> | undefined {
    return this.tools.get(id);
  }

  has(id: string): boolean {
    return this.tools.has(id);
  }

  list(): ToolMeta[] {
    return [...this.tools.values()].map((t) => t.meta);
  }

  search(query: string, options: RegistrySearchOptions = {}): ToolMeta[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.list();
    return this.list().filter((meta) => {
      const extra = options.extraText ? options.extraText(meta.id) : [];
      const haystack = [
        meta.id,
        meta.category,
        ...meta.tags,
        ...meta.keywords,
        ...extra,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }
}
