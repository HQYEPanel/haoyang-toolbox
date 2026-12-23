import { convertZh } from "./zh";

/** 填充文章生成：按语言挑取本地模板随机拼接段落（占位文本，不代表事实或观点）。 */

export type ArticleLocale = "zh-CN" | "zh-TW" | "en-US";

const CN = {
  open: [
    "关于{topic}，先把问题放回到具体场景里，而不是先找一套正确的说法。",
    "讨论{topic}时，最容易被忽略的往往不是方向，而是约束条件。",
    "很多人一上来就把{topic}说成趋势，可趋势并不能代替步骤。",
    "如果只看结果，{topic}好像已经有了答案；一旦落到执行，缺口就会露出来。",
  ],
  body: [
    "先问一句：这件事到底要解决谁的问题。{topic}一旦离开具体对象，就很容易变成口号。",
    "资源总是有限的。与其把{topic}铺得很大，不如先做出一个能被验证的小闭环。",
    "信息会过时，流程会变形。真正能托住{topic}的，是可复查的记录和可调整的节奏。",
    "有人把复杂问题简化成态度，也有人把简单问题包装成体系。{topic}两边都要防。",
    "进展往往不来自一次动员，而来自把同一件小事连续做对。{topic}尤其如此。",
    "当各方目标不一致时，再完整的方案也会在接口处卡住。{topic}需要先对齐边界。",
    "失败并不少见。少见的是把失败拆开看：是判断错了，还是执行没跟上。这对{topic}同样适用。",
    "工具可以加速，但不能替你做选择。选择仍然要回到{topic}本身的优先级。",
    "对外讲故事和对内做清单是两件事。前者负责动员，后者负责把{topic}做完。",
    "时间会放大偏差。今天看起来只是小的含糊，过几周就会变成{topic}的主要成本。",
  ],
  close: [
    "所以，与其追一个更大的表述，不如先交出一个更清楚的下一步。这才是{topic}现在最需要的。",
    "把范围收窄、把标准写明、把复查做上，{topic}才会从讨论变成进展。",
    "最后留下的不是情绪，而是还能继续改的东西。{topic}也应该按这个标准来看。",
  ],
};

const EN = {
  open: [
    "On {topic}, start with the actual constraint, not with a sentence that sounds finished.",
    "People often talk about {topic} as if the direction were the hard part. The hard part is usually the tradeoff.",
    "If you only look at outcomes, {topic} already seems decided. Execution is where the gaps show.",
  ],
  body: [
    "Ask who this is for. Without a specific user, {topic} turns into a slogan.",
    "Capacity is limited. A smaller loop that can be checked beats a wide plan for {topic}.",
    "Tools speed things up. They do not choose the order of work. That choice still belongs to {topic}.",
    "When goals diverge, even a complete design stalls at the seams. Align the edges of {topic} first.",
    "Progress is rarely one speech. It is the same small step done correctly, again, for {topic}.",
    "Failure is common. What is rare is splitting it: bad judgment, or weak follow-through. {topic} needs that split.",
    "A story can gather people. A checklist finishes the work. {topic} needs both, in that order.",
    "Ambiguity compounds. A small blur today becomes the main cost of {topic} in a few weeks.",
  ],
  close: [
    "So shrink the scope, write the standard, and leave something you can revise. That is the next move for {topic}.",
    "A clearer next step is worth more than a larger claim. That is what {topic} needs now.",
  ],
};

type Pack = typeof CN;

function pick<T>(items: T[], rand: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rand() * items.length));
  return items[index] ?? items[0] as T;
}

function fill(template: string, topic: string, quote: boolean): string {
  const value = quote ? `「${topic}」` : topic;
  return template.replaceAll("{topic}", value);
}

function paragraph(topic: string, pack: Pack, rand: () => number, quote: boolean): string {
  const used = new Set<string>();
  const parts = [fill(pick(pack.open, rand), topic, quote)];
  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i += 1) {
    let next = fill(pick(pack.body, rand), topic, quote);
    let guard = 0;
    while (used.has(next) && guard < 8) {
      next = fill(pick(pack.body, rand), topic, quote);
      guard += 1;
    }
    used.add(next);
    parts.push(next);
  }
  parts.push(fill(pick(pack.close, rand), topic, quote));
  return parts.join("");
}

/** 围绕主题生成 1–8 段占位文章；主题为空时用“这件事 / this work”；zh-TW 会自动做简体转繁体。 */
export function generateArticle(
  topic: string,
  paragraphs: number,
  locale: ArticleLocale = "zh-CN",
  rand: () => number = Math.random,
): string {
  const clean = topic.trim() || (locale === "en-US" ? "this work" : "这件事");
  const n = Math.min(8, Math.max(1, Math.round(Number.isFinite(paragraphs) ? paragraphs : 1)));
  const pack = locale === "en-US" ? EN : CN;
  const quote = locale !== "en-US";
  const blocks = Array.from({ length: n }, () => paragraph(clean, pack, rand, quote));
  const text = blocks.join("\n\n");
  return locale === "zh-TW" ? convertZh(text, "s2t") : text;
}
