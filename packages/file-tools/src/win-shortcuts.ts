/**
 * Windows 常用快捷键参考（本地数据）：Windows 10 / 11 通用快捷键，分 7 类，含中英文说明。
 * 每条给出按键组合与功能；浏览器与编辑类在对应应用中通用，终端类以 Windows Terminal / PowerShell 为准。
 */

export type ShortcutCategory = "system" | "window" | "explorer" | "screenshot" | "browser" | "edit" | "terminal";

export interface ShortcutItem {
  id: string;
  keys: string;
  zh: string;
  en: string;
  category: ShortcutCategory;
}

export const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  "system",
  "window",
  "explorer",
  "screenshot",
  "browser",
  "edit",
  "terminal",
];

type Row = [id: string, keys: string, zh: string, en: string, category: ShortcutCategory];

const ROWS: Row[] = [
  // 系统与开始菜单
  ["start-menu", "Win", "打开开始菜单", "Open the Start menu", "system"],
  ["open-settings", "Win + I", "打开设置", "Open Settings", "system"],
  ["open-search", "Win + S", "打开搜索", "Open Search", "system"],
  ["run-dialog", "Win + R", "打开“运行”对话框", "Open the Run dialog", "system"],
  ["lock-pc", "Win + L", "锁定电脑", "Lock the PC", "system"],
  ["show-desktop", "Win + D", "显示或隐藏桌面", "Show or hide the desktop", "system"],
  ["task-view", "Win + Tab", "打开任务视图", "Open Task View", "system"],
  ["clipboard-history", "Win + V", "打开剪贴板历史", "Open clipboard history", "system"],
  ["quick-link", "Win + X", "打开快捷链接菜单（Win + X 菜单）", "Open the Quick Link menu", "system"],
  ["quick-settings", "Win + A", "打开快速设置", "Open Quick Settings", "system"],
  ["notifications", "Win + N", "打开通知中心", "Open the notification center", "system"],
  ["minimize-all", "Win + M", "最小化所有窗口", "Minimize all windows", "system"],
  ["project-display", "Win + P", "选择投影或显示模式", "Choose a presentation or display mode", "system"],
  ["system-info", "Win + Pause", "打开系统信息页面", "Open the system information page", "system"],
  ["emoji-panel", "Win + .", "打开表情符号面板", "Open the emoji panel", "system"],
  ["snap-layouts", "Win + Z", "打开贴靠布局", "Open snap layouts", "system"],
  ["cast-devices", "Win + K", "打开投放（连接无线显示设备）", "Open Cast to connect wireless displays", "system"],
  ["new-desktop", "Win + Ctrl + D", "新建虚拟桌面", "Create a new virtual desktop", "system"],
  ["desktop-right", "Win + Ctrl + →", "切换到右侧虚拟桌面", "Switch to the virtual desktop on the right", "system"],
  ["desktop-left", "Win + Ctrl + ←", "切换到左侧虚拟桌面", "Switch to the virtual desktop on the left", "system"],
  ["close-desktop", "Win + Ctrl + F4", "关闭当前虚拟桌面", "Close the current virtual desktop", "system"],
  // 窗口与桌面管理
  ["switch-apps", "Alt + Tab", "切换应用窗口", "Switch between open apps", "window"],
  ["close-window", "Alt + F4", "关闭当前窗口或退出应用", "Close the active window or app", "window"],
  ["window-menu", "Alt + Space", "打开窗口控制菜单", "Open the window control menu", "window"],
  ["maximize-window", "Win + ↑", "最大化窗口", "Maximize the window", "window"],
  ["minimize-window", "Win + ↓", "最小化或还原窗口", "Minimize or restore the window", "window"],
  ["snap-left", "Win + ←", "将窗口贴靠到左半屏", "Snap the window to the left half", "window"],
  ["snap-right", "Win + →", "将窗口贴靠到右半屏", "Snap the window to the right half", "window"],
  ["move-monitor-left", "Win + Shift + ←", "将窗口移到左侧显示器", "Move the window to the left monitor", "window"],
  ["move-monitor-right", "Win + Shift + →", "将窗口移到右侧显示器", "Move the window to the right monitor", "window"],
  ["restore-minimized", "Win + Shift + M", "还原最小化的窗口", "Restore minimized windows", "window"],
  ["minimize-others", "Win + Home", "最小化除当前窗口外的所有窗口", "Minimize all windows except the active one", "window"],
  ["cycle-windows", "Alt + Esc", "按顺序切换窗口", "Cycle through windows in order", "window"],
  // 文件资源管理器
  ["open-explorer", "Win + E", "打开文件资源管理器", "Open File Explorer", "explorer"],
  ["new-folder", "Ctrl + Shift + N", "新建文件夹", "Create a new folder", "explorer"],
  ["focus-address", "Alt + D", "选中地址栏", "Focus the address bar", "explorer"],
  ["go-up-folder", "Alt + ↑", "返回上一级文件夹", "Go up one folder", "explorer"],
  ["go-back", "Alt + ←", "返回上一个位置", "Go back to the previous location", "explorer"],
  ["rename-item", "F2", "重命名所选项目", "Rename the selected item", "explorer"],
  ["refresh-window", "F5", "刷新当前窗口", "Refresh the window", "explorer"],
  ["permanent-delete", "Shift + Delete", "永久删除（不进入回收站）", "Permanently delete (skip the Recycle Bin)", "explorer"],
  ["item-properties", "Alt + Enter", "查看所选项目的属性", "Show properties of the selected item", "explorer"],
  // 截图与录屏
  ["prtscn-clipboard", "PrtScn", "全屏截图并复制到剪贴板", "Capture the full screen to the clipboard", "screenshot"],
  ["region-snip", "Win + Shift + S", "区域截图（截图工具）", "Capture a region with Snipping Tool", "screenshot"],
  ["window-snip", "Alt + PrtScn", "截取当前窗口到剪贴板", "Capture the active window to the clipboard", "screenshot"],
  ["save-screenshot", "Win + PrtScn", "全屏截图并保存到“屏幕截图”文件夹", "Capture the full screen to the Screenshots folder", "screenshot"],
  ["game-bar", "Win + G", "打开 Xbox Game Bar", "Open Xbox Game Bar", "screenshot"],
  ["record-toggle", "Win + Alt + R", "开始或停止录制", "Start or stop recording", "screenshot"],
  // 浏览器通用
  ["new-tab", "Ctrl + T", "新建标签页", "Open a new tab", "browser"],
  ["close-tab", "Ctrl + W", "关闭当前标签页", "Close the current tab", "browser"],
  ["reopen-tab", "Ctrl + Shift + T", "重新打开刚关闭的标签页", "Reopen the last closed tab", "browser"],
  ["next-tab", "Ctrl + Tab", "切换到下一个标签页", "Go to the next tab", "browser"],
  ["prev-tab", "Ctrl + Shift + Tab", "切换到上一个标签页", "Go to the previous tab", "browser"],
  ["browser-address", "Ctrl + L", "选中并编辑地址栏", "Focus the address bar", "browser"],
  ["bookmark-page", "Ctrl + D", "收藏当前网页", "Bookmark the current page", "browser"],
  ["incognito-window", "Ctrl + Shift + N", "打开无痕窗口（Chrome / Edge）", "Open an Incognito window (Chrome / Edge)", "browser"],
  ["browser-history", "Ctrl + H", "打开历史记录", "Open history", "browser"],
  ["browser-downloads", "Ctrl + J", "打开下载内容", "Open downloads", "browser"],
  ["reload-page", "Ctrl + R", "刷新当前网页", "Reload the current page", "browser"],
  ["clear-browsing-data", "Ctrl + Shift + Delete", "清除浏览数据", "Clear browsing data", "browser"],
  // 通用编辑
  ["copy", "Ctrl + C", "复制", "Copy", "edit"],
  ["cut", "Ctrl + X", "剪切", "Cut", "edit"],
  ["paste", "Ctrl + V", "粘贴", "Paste", "edit"],
  ["paste-plain", "Ctrl + Shift + V", "纯文本粘贴（部分应用支持）", "Paste as plain text (some apps)", "edit"],
  ["undo", "Ctrl + Z", "撤销", "Undo", "edit"],
  ["redo", "Ctrl + Y", "重做", "Redo", "edit"],
  ["select-all", "Ctrl + A", "全选", "Select all", "edit"],
  ["find", "Ctrl + F", "查找", "Find", "edit"],
  ["save", "Ctrl + S", "保存", "Save", "edit"],
  ["print", "Ctrl + P", "打印", "Print", "edit"],
  ["doc-start", "Ctrl + Home", "移到文档开头", "Move to the beginning of the document", "edit"],
  ["doc-end", "Ctrl + End", "移到文档末尾", "Move to the end of the document", "edit"],
  // 终端
  ["autocomplete", "Tab", "自动补全命令或路径", "Autocomplete a command or path", "terminal"],
  ["history-prev", "↑", "上一条命令历史", "Previous command in history", "terminal"],
  ["history-next", "↓", "下一条命令历史", "Next command in history", "terminal"],
  ["interrupt-command", "Ctrl + C", "中断当前运行的命令", "Interrupt the running command", "terminal"],
  ["clear-screen", "Ctrl + L", "清屏", "Clear the terminal screen", "terminal"],
  ["copy-terminal", "Ctrl + Shift + C", "复制终端中选中的文本", "Copy selected terminal text", "terminal"],
  ["paste-terminal", "Ctrl + Shift + V", "将剪贴板内容粘贴到终端", "Paste clipboard content into the terminal", "terminal"],
];

export const WIN_SHORTCUTS: ShortcutItem[] = ROWS.map(([id, keys, zh, en, category]) => ({
  id,
  keys,
  zh,
  en,
  category,
}));

/** 拆分按键组合为键帽："Ctrl + Shift + N" → ["Ctrl", "Shift", "N"]。 */
export function shortcutKeyTokens(keys: string): string[] {
  return keys
    .split(/\s*\+\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function normalizeQuery(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

/** 按功能说明或按键组合搜索，并可限定分类；"win+e" 与 "Win + E" 都能匹配。 */
export function searchShortcuts(query: string, category: ShortcutCategory | "all" = "all"): ShortcutItem[] {
  const raw = query.trim().toLowerCase();
  const compact = normalizeQuery(query);
  return WIN_SHORTCUTS.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!raw) return true;
    return (
      item.zh.toLowerCase().includes(raw) ||
      item.en.toLowerCase().includes(raw) ||
      normalizeQuery(item.keys).includes(compact)
    );
  });
}
