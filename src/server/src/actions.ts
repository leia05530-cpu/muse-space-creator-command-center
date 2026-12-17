import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true), id: z.number() });
const okOnly = z.object({ ok: z.literal(true) });
const str = (max = 2000) => z.string().max(max).default("");
const numOrNull = z.number().int().min(0).max(999999999).nullable().default(null);

const profileRow = z.object({
  accountName: z.string(), positioning: z.string(), audience: z.string(),
  pillars: z.string(), platforms: z.string(), cadence: z.string(), note: z.string(),
});
const materialRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), note: z.string(),
  tags: z.string(), createdAt: z.number(),
});
const topicRow = z.object({
  id: z.number(), title: z.string(), angle: z.string(), platform: z.string(),
  priority: z.string(), status: z.string(), source: z.string(), url: z.string(),
  note: z.string(), createdAt: z.number(),
});
const projectRow = z.object({
  id: z.number(), title: z.string(), hook: z.string(), script: z.string(),
  caption: z.string(), tags: z.string(), shootNotes: z.string(), platform: z.string(),
  status: z.string(), scheduledDate: z.string(), publishedDate: z.string(),
  views: z.number().nullable(), likes: z.number().nullable(),
  comments: z.number().nullable(), shares: z.number().nullable(),
  favorites: z.number().nullable(), reviewNote: z.string(),
  topicId: z.number().nullable(), createdAt: z.number(), updatedAt: z.number(),
});
const radarRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), source: z.string(),
  platform: z.string(), category: z.string(), priority: z.string(), status: z.string(),
  discardReason: z.string(), snippet: z.string(), dupNote: z.string(),
  origin: z.string(), createdAt: z.number(),
});
const todoRow = z.object({
  id: z.number(), title: z.string(), date: z.string(), time: z.string(),
  status: z.string(), note: z.string(), createdAt: z.number(),
});
const inspirationRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), note: z.string(),
  tags: z.string(), converted: z.number(), createdAt: z.number(),
});
const recordRow = z.object({
  id: z.number(), module: z.string(), title: z.string(), status: z.string(),
  date: z.string(), amount: z.number().nullable(), data: z.string(),
  createdAt: z.number(), updatedAt: z.number(),
});
const briefingRow = z.object({
  id: z.number(), date: z.string(), text: z.string(), updatedAt: z.number(),
});

async function setMeta(ctx: Ctx, key: string, value: string) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.meta).where(eq(schema.meta.key, key));
  if (existing.length) {
    await db.update(schema.meta).set({ value }).where(eq(schema.meta.key, key));
  } else {
    await db.insert(schema.meta).values({ key, value });
  }
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

function similarTitle(a: string, b: string): boolean {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (na.length < 6 || nb.length < 6) return na === nb && na.length > 0;
  return na.includes(nb) || nb.includes(na);
}

const RADAR_QUERIES: { q: string; category: string }[] = [
  { q: "AI大模型 最新发布 动态 新闻", category: "大模型动态" },
  { q: "AI工具 新产品 上线 值得试", category: "AI工具" },
  { q: "AI视频生成 生图 新模型 玩法", category: "AI视频/生图" },
];

async function runRefreshRadar(ctx: Ctx): Promise<{ added: number; skipped: number; error: string }> {
  const db = ctx.db<typeof schema>();
  const [radar, topics, projects] = await Promise.all([
    db.select().from(schema.radarItems),
    db.select().from(schema.topics),
    db.select().from(schema.projects),
  ]);
  const seenUrls = new Set(radar.map((r) => r.url).filter(Boolean));
  let added = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const { q, category } of RADAR_QUERIES) {
    let results: { title: string; url: string | null; source: string | null; snippet: string | null }[] = [];
    try {
      const res = await ctx.tool.web_search(q);
      results = res.content.results.slice(0, 8);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    for (const r of results) {
      const title = (r.title ?? "").trim();
      const url = (r.url ?? "").trim();
      if (!title) { skipped++; continue; }
      if (url && seenUrls.has(url)) { skipped++; continue; }
      if (radar.some((x) => similarTitle(x.title, title))) { skipped++; continue; }
      const dupTopic = topics.find((t) => similarTitle(t.title, title));
      const dupProject = projects.find((p) => similarTitle(p.title, title));
      const dupNote = dupProject
        ? `疑似与已${dupProject.status === "已发布" ? "发布" : "立项"}内容《${dupProject.title}》重复`
        : dupTopic
          ? `疑似与选题库《${dupTopic.title}》重复`
          : "";
      await db.insert(schema.radarItems).values({
        title: title.slice(0, 300),
        url,
        source: (r.source ?? "").slice(0, 120),
        platform: "",
        category,
        priority: "中",
        status: "待筛选",
        snippet: (r.snippet ?? "").replace(/\s+/g, " ").slice(0, 400),
        dupNote,
        origin: "自动",
      });
      if (url) seenUrls.add(url);
      added++;
    }
  }
  await setMeta(ctx, "radar_refreshed_at", new Date().toISOString());
  await setMeta(ctx, "radar_last_added", String(added));
  ctx.invalidateQueries();
  return { added, skipped, error: errors.join("；") };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .trim();
}

async function fetchLinkMeta(url: string): Promise<{ title: string; description: string }> {
  try {
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; MuseSpace/1.0)" },
      redirect: "follow",
    });
    if (!resp.ok) return { title: "", description: "" };
    const html = (await resp.text()).slice(0, 300000);
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1];
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    const desc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? "";
    return {
      title: decodeEntities(ogTitle ?? titleTag ?? "").slice(0, 300),
      description: decodeEntities(desc).slice(0, 400),
    };
  } catch {
    return { title: "", description: "" };
  }
}

export const Actions = {
  bootstrap: defineAction({
    description: "一次返回创作者指挥中心全部数据：定位卡、素材、选题、项目、雷达、待办、灵感、播客、简报与同步状态。",
    request: z.object({}),
    response: z.object({
      profile: profileRow,
      materials: z.array(materialRow),
      topics: z.array(topicRow),
      projects: z.array(projectRow),
      radar: z.array(radarRow),
      todos: z.array(todoRow),
      inspirations: z.array(inspirationRow),
      briefings: z.array(briefingRow),
      records: z.array(recordRow),
      meta: z.record(z.string(), z.string()),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [profileRows, materials, topics, projects, radar, todos, inspirations, briefings, metaRows, recordRows] =
        await Promise.all([
          db.select().from(schema.profile),
          db.select().from(schema.materials).orderBy(desc(schema.materials.id)),
          db.select().from(schema.topics).orderBy(desc(schema.topics.id)),
          db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)),
          db.select().from(schema.radarItems).orderBy(desc(schema.radarItems.id)).limit(300),
          db.select().from(schema.todos).orderBy(asc(schema.todos.date), asc(schema.todos.time), asc(schema.todos.id)),
          db.select().from(schema.inspirations).orderBy(desc(schema.inspirations.id)),
          db.select().from(schema.briefings).orderBy(desc(schema.briefings.date)).limit(30),
          db.select().from(schema.meta),
          db.select().from(schema.records).orderBy(desc(schema.records.id)).limit(2000),
        ]);
      const p = profileRows[0];
      return {
        profile: p
          ? { accountName: p.accountName, positioning: p.positioning, audience: p.audience, pillars: p.pillars, platforms: p.platforms, cadence: p.cadence, note: p.note }
          : { accountName: "", positioning: "", audience: "", pillars: "", platforms: "", cadence: "", note: "" },
        materials: materials.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        topics: topics.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        projects: projects.map((r) => ({ ...r, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() })),
        radar: radar.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        todos: todos.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        inspirations: inspirations.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        briefings: briefings.map((r) => ({ ...r, updatedAt: r.updatedAt.getTime() })),
        meta: Object.fromEntries(metaRows.map((r) => [r.key, r.value])),
        records: recordRows.map((r) => ({ ...r, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() })),
      };
    },
  }),

  saveProfile: defineAction({
    description: "保存账号定位卡（账号名、定位、受众、内容支柱、平台、更新节奏）。",
    request: profileRow,
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.profile);
      if (existing.length) await db.update(schema.profile).set(args).where(eq(schema.profile.id, 1));
      else await db.insert(schema.profile).values({ id: 1, ...args });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  completeOnboarding: defineAction({
    description: "完成首次使用引导：保存创作者自己的昵称、账号定位与主平台，并标记已引导。",
    request: z.object({
      accountName: z.string().trim().max(80).default(""),
      positioning: z.string().trim().max(200).default(""),
      platforms: z.string().trim().max(200).default(""),
    }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.profile);
      const base = existing[0]
        ? { accountName: existing[0].accountName, positioning: existing[0].positioning, audience: existing[0].audience, pillars: existing[0].pillars, platforms: existing[0].platforms, cadence: existing[0].cadence, note: existing[0].note }
        : { accountName: "", positioning: "", audience: "", pillars: "", platforms: "", cadence: "", note: "" };
      const merged = {
        ...base,
        accountName: args.accountName || base.accountName,
        positioning: args.positioning || base.positioning,
        platforms: args.platforms || base.platforms,
      };
      if (existing.length) await db.update(schema.profile).set(merged).where(eq(schema.profile.id, 1));
      else await db.insert(schema.profile).values({ id: 1, ...merged });
      await setMeta(ctx, "onboarded", "1");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSetting: defineAction({
    description: "保存设置：首次引导完成标记。",
    request: z.object({
      key: z.enum(["onboarded"]),
      value: z.string().max(4000),
    }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await setMeta(ctx, args.key, args.value);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedExamples: defineAction({
    description: "载入明确标注【示例】的演示数据，方便新用户看懂各模块用法；可用 clearExamples 一键清空。",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), added: z.number() }),
    async handler(ctx): Promise<{ ok: true; added: number }> {
      const db = ctx.db<typeof schema>();
      const today = new Date();
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const inDays = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return fmt(d); };
      let added = 0;
      const existingTopics = await db.select().from(schema.topics);
      if (!existingTopics.some((t) => t.title.startsWith("【示例】"))) {
        await db.insert(schema.topics).values({
          title: "【示例】用 AI 把一条热点做成 60 秒视频", angle: "示例角度：先讲结论，再演示三步操作",
          platform: "抖音", priority: "高", status: "待做", source: "示例", url: "", note: "示例数据，可在指挥中心底部一键清空",
        }); added++;
        await db.insert(schema.projects).values({
          title: "【示例】我的第一条 AI 工具实测", hook: "示例钩子：这个免费工具，替我省了两小时",
          script: "示例脚本提纲：开场抛问题 → 现场演示 → 结论与避坑。", caption: "示例发布文案，改成你自己的说法。",
          tags: "#AI工具 #示例", platform: "抖音", status: "脚本", scheduledDate: inDays(2),
        }); added++;
        await db.insert(schema.todos).values([
          { title: "【示例】给示例项目写脚本提纲", date: fmt(today), time: "10:00", status: "待办", note: "示例待办" },
          { title: "【示例】复盘上一条内容的互动率", date: fmt(today), time: "20:00", status: "待办", note: "示例待办" },
        ]); added += 2;
        await db.insert(schema.inspirations).values({
          title: "【示例】刷到一个好案例，先收藏再拆解", url: "", note: "示例灵感：记下它为什么吸引人，能变成什么选题。", tags: "示例 案例",
        }); added++;
        await db.insert(schema.materials).values({
          title: "【示例】素材：官方发布说明链接", url: "", note: "示例素材，把链接换成你收集的原文。", tags: "示例",
        }); added++;
        await db.insert(schema.records).values([
          { module: "podcast", title: "【示例】第一期：我用 AI 做内容的复盘", status: "选题", date: fmt(today), amount: null, data: JSON.stringify({ example: true, notes: "示例调研笔记", script: "示例提纲：开场、三个发现、结尾提问。", audioStatus: "未录制" }) },
          { module: "quick_link", title: "【示例】我常用的生图工具", status: "", date: fmt(today), amount: null, data: JSON.stringify({ example: true, url: "https://example.com", note: "示例快捷入口，换成你自己的链接" }) },
        ]); added += 3;
      }
      ctx.invalidateQueries();
      return { ok: true, added };
    },
  }),

  clearExamples: defineAction({
    description: "一键清空全部【示例】演示数据，不影响用户自己录入的内容。",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), removed: z.number() }),
    async handler(ctx): Promise<{ ok: true; removed: number }> {
      const db = ctx.db<typeof schema>();
      let removed = 0;
      const isExample = (title: string) => title.startsWith("【示例】");
      const tables = [
        { rows: await db.select().from(schema.topics), del: (id: number) => db.delete(schema.topics).where(eq(schema.topics.id, id)) },
        { rows: await db.select().from(schema.projects), del: (id: number) => db.delete(schema.projects).where(eq(schema.projects.id, id)) },
        { rows: await db.select().from(schema.todos), del: (id: number) => db.delete(schema.todos).where(eq(schema.todos.id, id)) },
        { rows: await db.select().from(schema.inspirations), del: (id: number) => db.delete(schema.inspirations).where(eq(schema.inspirations.id, id)) },
        { rows: await db.select().from(schema.materials), del: (id: number) => db.delete(schema.materials).where(eq(schema.materials.id, id)) },
      ];
      for (const t of tables) {
        for (const r of t.rows.filter((x) => isExample(x.title))) { await t.del(r.id); removed++; }
      }
      const recs = await db.select().from(schema.records);
      for (const r of recs.filter((x) => isExample(x.title) || x.data.includes('"example":true'))) {
        await db.delete(schema.records).where(eq(schema.records.id, r.id)); removed++;
      }
      ctx.invalidateQueries();
      return { ok: true, removed };
    },
  }),

  saveMaterial: defineAction({
    description: "新增或更新一条素材（标题、链接、备注、标签）。",
    request: z.object({ id: z.number().optional(), title: z.string().trim().min(1).max(300), url: str(1000), note: str(), tags: str(300) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.materials).set(values).where(eq(schema.materials.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.materials).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteMaterial: defineAction({
    description: "删除一条素材。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.materials).where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveTopic: defineAction({
    description: "新增或更新一个选题（标题、角度、平台、优先级、状态、来源）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      angle: str(), platform: str(60), priority: str(10), status: str(20),
      source: str(200), url: str(1000), note: str(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.topics).set(values).where(eq(schema.topics.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.topics).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteTopic: defineAction({
    description: "删除一个选题。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.topics).where(eq(schema.topics.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  convertTopic: defineAction({
    description: "把选题转成创作项目，并把选题状态标为已转项目。",
    request: z.object({ id: z.number() }), response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [topic] = await db.select().from(schema.topics).where(eq(schema.topics.id, args.id));
      if (!topic) throw new Error("选题不存在");
      const [row] = await db.insert(schema.projects).values({
        title: topic.title, hook: topic.angle, platform: topic.platform,
        status: "灵感", topicId: topic.id,
      }).returning();
      await db.update(schema.topics).set({ status: "已转项目" }).where(eq(schema.topics.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveProject: defineAction({
    description: "新增或更新创作项目（钩子、脚本、发布文案、标签、拍摄备注、状态、排期与复盘数据）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      hook: str(), script: str(20000), caption: str(5000), tags: str(500),
      shootNotes: str(5000), platform: str(60), status: str(20),
      scheduledDate: str(20), publishedDate: str(20),
      views: numOrNull, likes: numOrNull, comments: numOrNull,
      shares: numOrNull, favorites: numOrNull, reviewNote: str(5000),
      topicId: z.number().nullable().default(null),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.projects).set({ ...values, updatedAt: new Date() }).where(eq(schema.projects.id, id));
        ctx.invalidateQueries(); return { ok: true, id };
      }
      const [row] = await db.insert(schema.projects).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteProject: defineAction({
    description: "删除一个创作项目。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.projects).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveRadarItem: defineAction({
    description: "手动新增或更新一条雷达热点（标题、链接、来源、平台、分类、优先级）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      url: str(1000), source: str(200), platform: str(60), category: str(60),
      priority: str(10), snippet: str(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.radarItems).set(values).where(eq(schema.radarItems.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.radarItems).values({ ...values, origin: "手动" }).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteRadarItem: defineAction({
    description: "删除一条雷达条目。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.radarItems).where(eq(schema.radarItems.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  radarDecide: defineAction({
    description: "处理雷达条目：星标转入选题库、舍弃并记录原因、或恢复待筛选。",
    request: z.object({
      id: z.number(),
      decision: z.enum(["star", "discard", "restore"]),
      reason: str(500),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.radarItems).where(eq(schema.radarItems.id, args.id));
      if (!item) throw new Error("雷达条目不存在");
      if (args.decision === "star") {
        const [row] = await db.insert(schema.topics).values({
          title: item.title, angle: item.snippet, platform: item.platform,
          priority: item.priority, status: "待做",
          source: item.source || item.origin, url: item.url,
        }).returning();
        await db.update(schema.radarItems).set({ status: "已转选题" }).where(eq(schema.radarItems.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: row?.id ?? 0 };
      }
      if (args.decision === "discard") {
        await db.update(schema.radarItems)
          .set({ status: "已舍弃", discardReason: args.reason })
          .where(eq(schema.radarItems.id, args.id));
      } else {
        await db.update(schema.radarItems)
          .set({ status: "待筛选", discardReason: "" })
          .where(eq(schema.radarItems.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true, id: args.id };
    },
  }),

  refreshRadar: defineAction({
    description: "自动收集 AI 热点进选题雷达（大模型动态、AI 工具、AI 视频/生图三组公开搜索，去重后入库）。每日早晨定时调用，也可手动触发。",
    request: z.object({}),
    response: z.object({ added: z.number(), skipped: z.number(), error: z.string() }),
    async handler(ctx) {
      return runRefreshRadar(ctx);
    },
  }),

  importLink: defineAction({
    description: "粘贴链接自动生成草稿卡：抓取公开页面标题与摘要，存入选题雷达、灵感收藏箱或素材区；抓不到标题时保留链接待手填。",
    request: z.object({
      url: z.string().trim().min(4).max(2000),
      target: z.enum(["radar", "inspiration", "material"]),
    }),
    response: z.object({ ok: z.literal(true), id: z.number(), title: z.string(), fetched: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; id: number; title: string; fetched: boolean }> {
      const db = ctx.db<typeof schema>();
      let url = args.url;
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      const meta = await fetchLinkMeta(url);
      const title = meta.title || url;
      let host = "";
      try { host = new URL(url).hostname; } catch { /* keep empty */ }
      let id = 0;
      if (args.target === "radar") {
        const [row] = await db.insert(schema.radarItems).values({
          title, url, source: host, snippet: meta.description, origin: "链接",
        }).returning();
        id = row?.id ?? 0;
      } else if (args.target === "inspiration") {
        const [row] = await db.insert(schema.inspirations).values({
          title: meta.title, url, note: meta.description,
        }).returning();
        id = row?.id ?? 0;
      } else {
        const [row] = await db.insert(schema.materials).values({
          title, url, note: meta.description,
        }).returning();
        id = row?.id ?? 0;
      }
      ctx.invalidateQueries();
      return { ok: true, id, title, fetched: Boolean(meta.title) };
    },
  }),

  saveTodo: defineAction({
    description: "新增或更新时间线待办（标题、日期、时间、状态、备注）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      date: z.string().trim().min(10).max(10), time: str(10),
      status: str(20), note: str(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.todos).set(values).where(eq(schema.todos.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.todos).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteTodo: defineAction({
    description: "删除一条待办。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.todos).where(eq(schema.todos.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveInspiration: defineAction({
    description: "新增或更新灵感收藏（标题、链接、备注、标签）。",
    request: z.object({
      id: z.number().optional(), title: str(300), url: str(1000),
      note: str(2000), tags: str(300),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.inspirations).set(values).where(eq(schema.inspirations.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.inspirations).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteInspiration: defineAction({
    description: "删除一条灵感收藏。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.inspirations).where(eq(schema.inspirations.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  convertInspiration: defineAction({
    description: "把灵感收藏转成选题，并标记已转。",
    request: z.object({ id: z.number() }), response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.inspirations).where(eq(schema.inspirations.id, args.id));
      if (!item) throw new Error("灵感不存在");
      const [row] = await db.insert(schema.topics).values({
        title: item.title || item.note.slice(0, 80) || item.url,
        angle: item.note, url: item.url, source: "灵感收藏箱", status: "待做",
      }).returning();
      await db.update(schema.inspirations).set({ converted: 1 }).where(eq(schema.inspirations.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveBriefing: defineAction({
    description: "保存某日的晨间简报文本。",
    request: z.object({ date: z.string().trim().min(10).max(10), text: str(8000) }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.briefings).where(eq(schema.briefings.date, args.date));
      if (existing) {
        await db.update(schema.briefings)
          .set({ text: args.text, updatedAt: new Date() })
          .where(eq(schema.briefings.id, existing.id));
      } else {
        await db.insert(schema.briefings).values({ date: args.date, text: args.text });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRecord: defineAction({
    description: "新增或更新一条通用记录（播客条目与指挥中心快捷入口共用，data 为 JSON 文本）。",
    request: z.object({
      id: z.number().optional(), module: z.string().trim().min(1).max(40),
      title: str(500), status: str(40), date: str(30),
      amount: z.number().nullable().default(null), data: str(20000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.records).set({ ...values, updatedAt: new Date() }).where(eq(schema.records.id, id));
        ctx.invalidateQueries(); return { ok: true, id };
      }
      const [row] = await db.insert(schema.records).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  deleteRecord: defineAction({
    description: "删除一条通用记录（播客条目或快捷入口）。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.records).where(eq(schema.records.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),
} satisfies ActionsModule;
