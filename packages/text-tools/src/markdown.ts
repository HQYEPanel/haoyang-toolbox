/**
 * 轻量 Markdown → HTML 渲染（无第三方依赖，输出经过转义，链接只允许 http(s) / mailto / 锚点）。
 * 支持：围栏代码块、#~### 标题、段落、无序/有序列表、引用、分隔线、行内代码、粗体、斜体、链接。
 * 生成的 HTML 不含样式类，由宿主容器（.hy-markdown）负责排版。
 */

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeHref(raw: string): string {
  const href = raw.trim();
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  return "#";
}

function inline(text: string): string {
  return text
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label: string, href: string) => {
      return `<a href="${safeHref(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
}

/** 把 Markdown 文本渲染为安全的 HTML 片段。 */
export function renderMarkdown(src: string): string {
  const fences: string[] = [];
  let text = src.replace(/```[\w-]*\n?([\s\S]*?)```/g, (_, code: string) => {
    const i = fences.length;
    fences.push(`<pre><code>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
    return `\0F${i}\0`;
  });
  text = escapeHtml(text);

  const lines = text.split(/\r?\n/);
  const html: string[] = [];
  let inList: "ul" | "ol" | null = null;
  let para: string[] = [];

  function closeList(): void {
    if (inList) {
      html.push(`</${inList}>`);
      inList = null;
    }
  }

  function flushPara(): void {
    if (!para.length) return;
    html.push(`<p>${inline(para.join(" "))}</p>`);
    para = [];
  }

  for (const line of lines) {
    const fence = line.match(/^\0F(\d+)\0$/);
    if (fence) {
      flushPara();
      closeList();
      html.push(fences[Number(fence[1])]);
      continue;
    }
    if (/^\s*$/.test(line)) {
      flushPara();
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushPara();
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^---+$/.test(line)) {
      flushPara();
      closeList();
      html.push("<hr />");
      continue;
    }
    const ul = line.match(/^[-*]\s+(.+)$/);
    if (ul) {
      flushPara();
      if (inList !== "ul") {
        closeList();
        html.push("<ul>");
        inList = "ul";
      }
      html.push(`<li>${inline(ul[1])}</li>`);
      continue;
    }
    const ol = line.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      flushPara();
      if (inList !== "ol") {
        closeList();
        html.push("<ol>");
        inList = "ol";
      }
      html.push(`<li>${inline(ol[1])}</li>`);
      continue;
    }
    const quote = line.match(/^&gt;\s?(.*)$/);
    if (quote) {
      flushPara();
      closeList();
      html.push(`<blockquote>${inline(quote[1])}</blockquote>`);
      continue;
    }
    para.push(line);
  }
  flushPara();
  closeList();
  return html.join("");
}
