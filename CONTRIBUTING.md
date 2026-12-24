# 贡献指南（CONTRIBUTING）

感谢你愿意参与「昊炀开源工具箱」。本项目永久免费、源码公开，欢迎 Issue、文档、翻译、新工具与缺陷修复。

## 开发环境

- Node.js ≥ 22.12（见 `.nvmrc` 与 `package.json#engines`），pnpm 11（仓库通过 `packageManager` 固定为 pnpm 11.2.2）
- 桌面端需要 Rust stable（≥ 1.77.2）及平台依赖，见 `apps/desktop/README.md`

```bash
pnpm install
pnpm dev            # http://localhost:5173
pnpm verify         # i18n 检查 + 类型检查 + 单元测试 + Web 构建（提交前必须通过）
```

## 可以贡献什么

- **新工具**：严格按 `docs/prd/batch-1-tools.md` 的验收底线；先在 Issue 里说明输入/输出/边界，避免重复劳动。
- **三语翻译**：所有界面文案必须同时补齐 `zh-CN`、`zh-TW`、`en-US`；繁体请使用当地用语，不做机械字形转换。
- **缺陷修复**：附复现步骤；算法层问题请补一条会失败的单元测试。
- **文档与教程**：放在 `docs/`，与功能保持一致，不夸大能力。

## 新增工具的五步

1. 在对应 `packages/<board>-tools/src/` 写纯函数（不访问 DOM、不读全局状态），并写 `*.test.ts`。
2. 在 `apps/web/src/tools/catalog.ts` 登记 `ToolMeta`：`id`、`category`、`status`、`tags`、`keywords`。
3. 在 `packages/locales/{zh-CN,zh-TW,en-US}/tools.json` 补齐 `name`、`description` 及工具内文案。
4. 在 `apps/web/src/tools/` 编写 Vue 组件（复用 `packages/ui` 的组件与 `.hy-*` 样式），并注册到 `components.ts`。
5. 运行 `pnpm verify`，全部通过后提交 PR。

## 编码约定

- TypeScript 严格模式；公共包遵循 `verbatimModuleSyntax`，类型导入使用 `import type`。
- 工具算法对非法输入抛出带固定 code 的 `Error`（如 `invalid`、`tooLarge`）或返回结构化结果（如 `{ text, count, error }`）；组件用 try/catch 或返回值映射为三语文案，不把原始异常文本直接展示给用户。
- 界面文案一律走 vue-i18n，不写死中文；新增文案遵守 `docs/i18n.md` 的规则（占位符 `{name}`，禁止 `|`、`@` 和未配对花括号）。
- 不引入与功能无关的依赖；新增依赖须在 `docs/licensing.md` 登记并确认许可证兼容。
- 保持既有代码风格（2 空格缩进、双引号、分号、尾逗号）；不提交生成物与本地配置。

## 提交与 PR

- 提交信息建议使用：`feat(tools): 新增图片压缩`、`fix(web): 修复 JSON 错误提示`、`docs: 补充 i18n 规则`、`chore(ci): ...`。
- PR 请说明：改了什么、为什么、如何验证，并勾选 `pnpm verify` 通过。
- 涉及界面变化的 PR 请附上三语截图或说明已人工检查三种语言与深浅色。
- 提交贡献即表示你同意该贡献按所修改组件的许可证发布（见 `LICENSE` 与 `docs/licensing.md`），并确认代码为原创或来自兼容许可证的代码且已注明来源。

## 不接受的贡献

- 复制第三方受保护代码、图标、文案、字体或数据；
- 绕过验证码、规避访问控制、未授权的采集/攻击功能；
- 隐藏的数据上传、遥测或付费墙；
- 未经校验的历法、医疗、法律等敏感数据或结论。
