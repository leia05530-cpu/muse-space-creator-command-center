import { useMemo, useState } from "react";
import { api } from "./api";
import {
Chip, CopyBtn, EditorCard, Empty, ErrText, GhostBtn, Labeled, PLATFORMS,
PRIORITIES, PROJECT_STAGES, PrimaryBtn, SectionTitle, engagementRate,
daysUntil, fmtDate, fmtNum, moduleRecords, recData, todayStr, useAct,
type Data, type Project, type RadarItem, type TabId, type Topic,
} from "./lib";

/* ---------------- 指挥中心 ---------------- */

export function HomeView({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const today = todayStr();
  const todayTodos = data.todos.filter((t) => t.date === today);
  const openTodos = todayTodos.filter((t) => t.status !== "已完成");
  const inProgress = data.projects.filter((p) => p.status !== "已发布" && p.status !== "灵感");
  const ideas = data.projects.filter((p) => p.status === "灵感");
  const pendingReview = data.projects.filter(
    (p) => p.status === "已发布" && (p.views == null || !p.reviewNote),
  );
  const radarNew = data.radar.filter((r) => r.status === "待筛选");
  const briefing = data.briefings.find((b) => b.date === today);
  const [briefDraft, setBriefDraft] = useState<string | null>(null);
  const saveBrief = useAct((text: string) => api.saveBriefing({ date: today, text }));
  const toggleTodo = useAct((args: Parameters<typeof api.saveTodo>[0]) => api.saveTodo(args));

  const autoSummary = [
    `今日待办 ${openTodos.length} 项${openTodos[0] ? `，先做「${openTodos[0].title}」` : ""}`,
    `进行中项目 ${inProgress.length} 个，灵感池 ${ideas.length} 个`,
    `雷达待筛选 ${radarNew.length} 条`,
    pendingReview.length ? `待复盘 ${pendingReview.length} 条已发布内容` : "暂无待复盘",
  ].join("；") + "。";

  const now = new Date();
  return (
    <div className="space-y-7">
      <header className="border-b-4 border-double border-[var(--ink)] pb-4">
        <p className="text-sm text-[var(--dim)]">
          {now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()} 日 · {fmtDate(today).split(" ")[1]}
        </p>
        <h1 className="font-serif-cn mt-1 text-3xl font-black leading-tight">
          今日作战图
        </h1>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            { n: openTodos.length, label: "今日待办", tab: "todos" as TabId },
            { n: inProgress.length, label: "进行中", tab: "pipeline" as TabId },
            { n: radarNew.length, label: "雷达待筛", tab: "radar" as TabId },
            { n: pendingReview.length, label: "待复盘", tab: "pipeline" as TabId },
          ].map((s) => (
            <button
              key={s.label} type="button" onClick={() => go(s.tab)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1 py-3"
              aria-label={`${s.label} ${s.n}，打开对应模块`}
            >
              <span className="font-serif-cn block text-2xl font-black text-[var(--accent)]">{s.n}</span>
              <span className="text-xs text-[var(--dim)]">{s.label}</span>
            </button>
          ))}
        </div>
      </header>

      {(() => {
        const alerts = [
          ...data.todos
            .filter((x) => x.date < today && x.status !== "已完成")
            .map((x) => ({ label: `积压任务《${x.title}》已过期 ${-(daysUntil(x.date) ?? 0)} 天`, tab: "todos" as TabId })),
          ...data.projects
            .filter((x) => x.status !== "已发布" && x.scheduledDate && (daysUntil(x.scheduledDate) ?? 99) <= 1)
            .map((x) => ({ label: `项目《${x.title}》${(daysUntil(x.scheduledDate) ?? 0) < 0 ? "已过排期" : (daysUntil(x.scheduledDate) ?? 0) === 0 ? "今天排期发布" : "明天排期发布"}`, tab: "pipeline" as TabId })),
        ];
        if (!alerts.length) return null;
        return (
          <section className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-3">
            <p className="text-sm font-semibold text-[var(--accent)]">到期预警</p>
            <ul className="mt-1 space-y-1">
              {alerts.slice(0, 6).map((a, i) => (
                <li key={i}>
                  <button type="button" onClick={() => go(a.tab)} className="text-left text-sm underline">{a.label} →</button>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      <section>
        <SectionTitle extra={<Chip tone="teal">晨间简报</Chip>}>今晨简报</SectionTitle>
        <p className="text-sm leading-6">{autoSummary}</p>
        {briefDraft === null ? (
          <div className="mt-2">
            {briefing?.text
              ? <p className="whitespace-pre-wrap rounded-lg bg-[var(--surface2)] p-3 text-sm leading-6">{briefing.text}</p>
              : <p className="text-sm text-[var(--dim)]">还没有写今天的简报备注。</p>}
            <div className="mt-2 flex gap-2">
              <GhostBtn onClick={() => setBriefDraft(briefing?.text ?? "")}>
                {briefing?.text ? "编辑简报" : "写简报"}
              </GhostBtn>
              <CopyBtn text={`${fmtDate(today)} 简报\n${autoSummary}${briefing?.text ? `\n${briefing.text}` : ""}`} label="复制简报" />
            </div>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <textarea
              aria-label="晨间简报内容" className="field" rows={4} value={briefDraft}
              onChange={(e) => setBriefDraft(e.target.value)}
              placeholder="今天最重要的一件事、要盯的数据、要回的消息……"
            />
            <div className="flex gap-2">
              <PrimaryBtn disabled={saveBrief.isPending} onClick={() => saveBrief.mutate(briefDraft, { onSuccess: () => setBriefDraft(null) })}>
                保存简报
              </PrimaryBtn>
              <GhostBtn onClick={() => setBriefDraft(null)}>取消</GhostBtn>
            </div>
            <ErrText error={saveBrief.error} />
          </div>
        )}
      </section>

      <section>
        <SectionTitle extra={<GhostBtn onClick={() => go("todos")}>全部待办</GhostBtn>}>今日任务</SectionTitle>
        {todayTodos.length === 0 ? (
          <Empty text="今天还没有排任务，去时间线待办里加第一条。" />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {todayTodos.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2.5">
                <button
                  type="button"
                  aria-label={t.status === "已完成" ? `恢复任务 ${t.title}` : `完成任务 ${t.title}`}
                  onClick={() => toggleTodo.mutate({
                    id: t.id, title: t.title, date: t.date, time: t.time,
                    status: t.status === "已完成" ? "待办" : "已完成", note: t.note,
                  })}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs ${
                    t.status === "已完成"
                      ? "border-[var(--teal)] bg-[var(--teal)] text-white"
                      : t.status === "进行中"
                        ? "border-[var(--accent)] text-[var(--accent)]"
                        : "border-[var(--border)] text-transparent"
                  }`}
                >✓</button>
                <span className="w-12 shrink-0 text-sm tabular-nums text-[var(--dim)]">{t.time || "—"}</span>
                <span className={`flex-1 text-sm ${t.status === "已完成" ? "text-[var(--dim)] line-through" : ""}`}>{t.title}</span>
                {t.status === "进行中" && <Chip tone="accent">进行中</Chip>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle extra={<GhostBtn onClick={() => go("pipeline")}>创作流水线</GhostBtn>}>进行中项目</SectionTitle>
        {inProgress.length === 0 && ideas.length === 0 ? (
          <Empty text="流水线还空着。从选题雷达星标一条，或在流水线里新建项目。" />
        ) : (
          <ul className="space-y-2">
            {[...inProgress, ...ideas].slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <Chip tone={p.status === "待发布" ? "accent" : "dim"}>{p.status}</Chip>
                <span className="flex-1 truncate text-sm font-medium">{p.title}</span>
                {p.scheduledDate && <span className="text-xs text-[var(--dim)]">排期 {fmtDate(p.scheduledDate)}</span>}
                {p.platform && <span className="text-xs text-[var(--dim)]">{p.platform}</span>}
              </li>
            ))}
          </ul>
        )}
        {pendingReview.length > 0 && (
          <p className="mt-3 text-sm text-[var(--accent)]">
            待复盘：{pendingReview.map((p) => `《${p.title}》`).join("、")}——去流水线复盘区填数据。
          </p>
        )}
      </section>

      <section>
        <SectionTitle extra={<GhostBtn onClick={() => go("radar")}>选题雷达</GhostBtn>}>雷达最新</SectionTitle>
        {radarNew.length === 0 ? (
          <Empty text="雷达暂无待筛选条目。每天早晨自动收集一次，也可去雷达页手动刷新。" />
        ) : (
          <ul className="space-y-2">
            {radarNew.slice(0, 3).map((r) => (
              <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-sm font-medium leading-5">{r.title}</p>
                <p className="mt-1 text-xs text-[var(--dim)]">
                  {[r.category, r.source, r.origin].filter(Boolean).join(" · ")}
                  {r.dupNote && <span className="text-[var(--danger)]"> · {r.dupNote}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <QuickLinks data={data} go={go} />
    </div>
  );
}

/* ---------------- 快捷入口（用户自填） ---------------- */

interface QuickLinkData { url?: string; note?: string }

function QuickLinks({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const [form, setForm] = useState({ name: "", url: "", note: "" });
  const [adding, setAdding] = useState(false);
  const save = useAct(
    (args: Parameters<typeof api.saveRecord>[0]) => api.saveRecord(args),
    () => { setForm({ name: "", url: "", note: "" }); setAdding(false); },
  );
  const del = useAct((id: number) => api.deleteRecord({ id }));
  const links = moduleRecords(data, "quick_link");
  const normalizeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
  return (
    <section>
      <SectionTitle extra={<GhostBtn onClick={() => setAdding(!adding)}>{adding ? "收起" : "＋ 添加入口"}</GhostBtn>}>
        快捷入口
      </SectionTitle>
      <p className="mb-3 text-sm text-[var(--dim)]">
        把你常用的工具、账号后台、其他空间链接钉在这里，自己填名称和网址，随时可删。
      </p>
      {adding && (
        <div className="mb-3 grid grid-cols-1 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-2">
          <input aria-label="入口名称" className="field" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="名称，如 我的生图工具" />
          <input aria-label="入口网址" className="field" value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="网址，如 example.com" />
          <input aria-label="入口备注" className="field sm:col-span-2" value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="备注（可选）：这个入口是干什么的" />
          <div className="sm:col-span-2">
            <PrimaryBtn disabled={save.isPending || !form.name.trim() || !form.url.trim()} onClick={() => save.mutate({
              module: "quick_link", title: form.name.trim(), status: "", date: todayStr(), amount: null,
              data: JSON.stringify({ url: normalizeUrl(form.url.trim()), note: form.note }),
            })}>保存入口</PrimaryBtn>
            <ErrText error={save.error} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {links.map((r) => {
          const d = recData<QuickLinkData>(r);
          return (
            <div key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="font-serif-cn font-bold">{r.title}</p>
              {d.note && <p className="mt-1 text-xs leading-5 text-[var(--dim)]">{d.note}</p>}
              <div className="mt-2 flex items-center gap-3">
                {d.url && (
                  <a className="text-sm font-medium text-[var(--accent)] underline" href={d.url} target="_blank" rel="noreferrer">
                    打开 ↗
                  </a>
                )}
                <button type="button" className="text-sm text-[var(--danger)]" onClick={() => del.mutate(r.id)}>删除</button>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => go("podcast")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-left">
          <p className="font-serif-cn font-bold">播客工作室</p>
          <p className="mt-1 text-xs leading-5 text-[var(--dim)]">选题 · 调研 · 脚本三栏</p>
        </button>
        <button type="button" onClick={() => go("inbox")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-left">
          <p className="font-serif-cn font-bold">灵感收藏箱</p>
          <p className="mt-1 text-xs leading-5 text-[var(--dim)]">链接收藏 · 标签 · 转选题</p>
        </button>
      </div>
      {links.length === 0 && !adding && (
        <p className="mt-2 text-sm text-[var(--dim)]">还没有自定义入口。示例：把你常用的生图/生视频工具、账号后台链接加进来。</p>
      )}
      <ErrText error={del.error} />
    </section>
  );
}

/* ---------------- 自媒体创作中心 ---------------- */

const ZONES = ["素材", "选题", "创作", "排期", "复盘"] as const;
type Zone = (typeof ZONES)[number];

export function PipelineView({ data }: { data: Data }) {
  const [zone, setZone] = useState<Zone>("创作");
  return (
    <div className="space-y-5">
      <ProfileCard data={data} />
      <nav aria-label="流水线五区" className="flex flex-wrap gap-1.5">
        {ZONES.map((z, i) => (
          <button
            key={z} type="button" onClick={() => setZone(z)} aria-pressed={zone === z}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
              zone === z ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"
            }`}
          >
            {i + 1} {z}
            {z === "选题" && ` ${data.topics.filter((t) => t.status === "待做").length}`}
            {z === "创作" && ` ${data.projects.filter((p) => p.status !== "已发布").length}`}
          </button>
        ))}
      </nav>
      {zone === "素材" && <MaterialsZone data={data} />}
      {zone === "选题" && <TopicsZone data={data} />}
      {zone === "创作" && <ProjectsZone data={data} />}
      {zone === "排期" && <CalendarZone data={data} />}
      {zone === "复盘" && <ReviewZone data={data} />}
    </div>
  );
}

function ProfileCard({ data }: { data: Data }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(data.profile);
  const save = useAct((args: typeof form) => api.saveProfile(args), () => setEditing(false));
  const p = data.profile;
  if (!editing) {
    return (
      <section className="rounded-xl border-2 border-[var(--ink)] bg-[var(--surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-serif-cn text-xl font-black">{p.accountName || "未命名账号"}</p>
            <p className="mt-0.5 text-sm text-[var(--accent)]">{p.positioning || "定位待填写"}</p>
          </div>
          <GhostBtn onClick={() => { setForm(p); setEditing(true); }}>编辑定位卡</GhostBtn>
        </div>
        <dl className="mt-3 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
          {[
            ["目标受众", p.audience], ["内容支柱", p.pillars],
            ["主平台", p.platforms], ["更新节奏", p.cadence],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="shrink-0 text-[var(--dim)]">{k}</dt>
              <dd className={v ? "" : "text-[var(--dim)]"}>{v || "待填写"}</dd>
            </div>
          ))}
        </dl>
        {p.note && <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--dim)]">{p.note}</p>}
      </section>
    );
  }
  const field = (label: string, key: keyof typeof form, ph: string) => (
    <Labeled label={label}>
      <input aria-label={label} className="field" value={form[key]} placeholder={ph}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </Labeled>
  );
  return (
    <EditorCard title="账号定位卡" onClose={() => setEditing(false)}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {field("账号名", "accountName", "例如：小林的 AI 实验室")}
        {field("一句话定位", "positioning", "例如：讲清 AI 工具与视频玩法的博主")}
        {field("目标受众", "audience", "谁在看、他们想解决什么")}
        {field("内容支柱", "pillars", "例如：工具实测 / 选题拆解 / 案例复盘")}
        {field("主平台", "platforms", "例如：抖音 + B站 + 小红书")}
        {field("更新节奏", "cadence", "例如：每周 3 更，周二四六")}
      </div>
      <div className="mt-3">
        <Labeled label="备注">
          <textarea aria-label="定位备注" className="field" rows={2} value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </Labeled>
      </div>
      <div className="mt-3 flex gap-2">
        <PrimaryBtn disabled={save.isPending} onClick={() => save.mutate(form)}>保存定位卡</PrimaryBtn>
        <GhostBtn onClick={() => setEditing(false)}>取消</GhostBtn>
      </div>
      <ErrText error={save.error} />
    </EditorCard>
  );
}

function MaterialsZone({ data }: { data: Data }) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [msg, setMsg] = useState("");
  const add = useAct(
    (args: Parameters<typeof api.saveMaterial>[0]) => api.saveMaterial(args),
    () => { setTitle(""); setUrl(""); setNote(""); },
  );
  const importLink = useAct(
    (u: string) => api.importLink({ url: u, target: "material" }),
    (res) => { setLinkUrl(""); setMsg(res.fetched ? `已抓取标题入库：${res.title}` : "没抓到标题，已按链接入库，可编辑补充。"); },
  );
  const del = useAct((id: number) => api.deleteMaterial({ id }));
  return (
    <section>
      <SectionTitle>素材收集</SectionTitle>
      <div className="mb-4 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex gap-2">
          <input aria-label="粘贴链接自动入库" className="field flex-1" value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)} placeholder="粘贴链接，自动抓标题入库" />
          <PrimaryBtn disabled={importLink.isPending || !linkUrl.trim()} onClick={() => importLink.mutate(linkUrl.trim())}>
            {importLink.isPending ? "抓取中…" : "入库"}
          </PrimaryBtn>
        </div>
        {msg && <p className="text-sm text-[var(--teal)]">{msg}</p>}
        <ErrText error={importLink.error} />
        <details>
          <summary className="cursor-pointer text-sm text-[var(--dim)]">手动添加素材</summary>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input aria-label="素材标题" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="标题（必填）" />
            <input aria-label="素材链接" className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="链接（可选）" />
            <input aria-label="素材备注" className="field sm:col-span-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="备注：能用在哪条内容里" />
          </div>
          <div className="mt-2">
            <PrimaryBtn disabled={add.isPending || !title.trim()}
              onClick={() => add.mutate({ title: title.trim(), url: url.trim(), note, tags: "" })}>
              添加素材
            </PrimaryBtn>
          </div>
          <ErrText error={add.error} />
        </details>
      </div>
      {data.materials.length === 0 ? <Empty text="素材区还空着。看到好案例、好数据、好截图链接，先丢进来。" /> : (
        <ul className="space-y-2">
          {data.materials.map((m) => (
            <li key={m.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
              <div className="flex items-start gap-2">
                <p className="flex-1 text-sm font-medium leading-5">{m.title}</p>
                <GhostBtn danger onClick={() => del.mutate(m.id)}>删除</GhostBtn>
              </div>
              {m.note && <p className="mt-1 text-sm text-[var(--dim)]">{m.note}</p>}
              {m.url && <a className="mt-1 block truncate text-xs text-[var(--accent)] underline" href={m.url} target="_blank" rel="noreferrer">{m.url}</a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TopicsZone({ data }: { data: Data }) {
  const [title, setTitle] = useState("");
  const [angle, setAngle] = useState("");
  const [platform, setPlatform] = useState("");
  const [priority, setPriority] = useState("中");
  const [showDone, setShowDone] = useState(false);
  const add = useAct(
    (args: Parameters<typeof api.saveTopic>[0]) => api.saveTopic(args),
    () => { setTitle(""); setAngle(""); },
  );
  const convert = useAct((id: number) => api.convertTopic({ id }));
  const del = useAct((id: number) => api.deleteTopic({ id }));
  const visible = data.topics.filter((t) => showDone || t.status === "待做");
  return (
    <section>
      <SectionTitle extra={
        <label className="flex items-center gap-1.5 text-sm text-[var(--dim)]">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="h-4 w-4" />
          显示已转/已舍弃
        </label>
      }>选题库</SectionTitle>
      <div className="mb-4 grid grid-cols-1 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-2">
        <input aria-label="选题标题" className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="选题标题（必填）" />
        <input aria-label="切入角度" className="field" value={angle} onChange={(e) => setAngle(e.target.value)} placeholder="切入角度 / 钩子" />
        <select aria-label="目标平台" className="field" value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="">目标平台（可选）</option>
          {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select aria-label="优先级" className="field" value={priority} onChange={(e) => setPriority(e.target.value)}>
          {PRIORITIES.map((p) => <option key={p} value={p}>优先级 {p}</option>)}
        </select>
        <div className="sm:col-span-2">
          <PrimaryBtn disabled={add.isPending || !title.trim()} onClick={() => add.mutate({
            title: title.trim(), angle, platform, priority, status: "待做", source: "手动", url: "", note: "",
          })}>加入选题库</PrimaryBtn>
          <ErrText error={add.error} />
        </div>
      </div>
      {visible.length === 0 ? <Empty text="选题库空着。去选题雷达星标热点，或在上面手动加一条。" /> : (
        <ul className="space-y-2">
          {visible.map((t) => (
            <TopicCard key={t.id} t={t} onConvert={() => convert.mutate(t.id)} onDelete={() => del.mutate(t.id)} />
          ))}
        </ul>
      )}
      <ErrText error={convert.error || del.error} />
    </section>
  );
}

function TopicCard({ t, onConvert, onDelete }: { t: Topic; onConvert: () => void; onDelete: () => void }) {
  return (
    <li className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={t.priority === "高" ? "accent" : "dim"}>{t.priority}优先</Chip>
        {t.platform && <Chip>{t.platform}</Chip>}
        {t.status !== "待做" && <Chip tone="teal">{t.status}</Chip>}
        {t.source && <span className="text-xs text-[var(--dim)]">来源 {t.source}</span>}
      </div>
      <p className="mt-1.5 text-sm font-medium leading-5">{t.title}</p>
      {t.angle && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{t.angle}</p>}
      <div className="mt-2 flex gap-2">
        {t.status === "待做" && <PrimaryBtn onClick={onConvert}>转项目 →</PrimaryBtn>}
        {t.url && <a className="self-center text-sm text-[var(--accent)] underline" href={t.url} target="_blank" rel="noreferrer">原链接 ↗</a>}
        <GhostBtn danger onClick={onDelete}>删除</GhostBtn>
      </div>
    </li>
  );
}

type ProjectForm = Omit<Project, "createdAt" | "updatedAt">;
const blankProject = (): ProjectForm => ({
  id: 0, title: "", hook: "", script: "", caption: "", tags: "", shootNotes: "",
  platform: "", status: "灵感", scheduledDate: "", publishedDate: "",
  views: null, likes: null, comments: null, shares: null, favorites: null,
  reviewNote: "", topicId: null,
});

function ProjectsZone({ data }: { data: Data }) {
  const [editing, setEditing] = useState<ProjectForm | null>(null);
  const [stageFilter, setStageFilter] = useState("全部");
  const save = useAct(
    (args: Parameters<typeof api.saveProject>[0]) => api.saveProject(args),
    () => setEditing(null),
  );
  const del = useAct((id: number) => api.deleteProject({ id }));
  const advance = useAct((args: Parameters<typeof api.saveProject>[0]) => api.saveProject(args));
  const visible = data.projects.filter((p) => stageFilter === "全部" || p.status === stageFilter);

  const toArgs = (p: ProjectForm) => ({ ...p, id: p.id || undefined });
  return (
    <section>
      <SectionTitle extra={<PrimaryBtn onClick={() => setEditing(blankProject())}>＋ 新项目</PrimaryBtn>}>
        创作项目
      </SectionTitle>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {["全部", ...PROJECT_STAGES].map((s) => (
          <button key={s} type="button" aria-pressed={stageFilter === s} onClick={() => setStageFilter(s)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${stageFilter === s ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
            {s}{s !== "全部" && ` ${data.projects.filter((p) => p.status === s).length}`}
          </button>
        ))}
      </div>
      {editing && (
        <div className="mb-4">
          <ProjectEditor
            form={editing} setForm={setEditing} saving={save.isPending} error={save.error}
            onSave={() => save.mutate(toArgs(editing))}
          />
        </div>
      )}
      {visible.length === 0 && !editing ? (
        <Empty text="这个阶段还没有项目。从选题库转一条进来，或点「新项目」。" />
      ) : (
        <ul className="space-y-2">
          {visible.map((p) => {
            const stageIdx = PROJECT_STAGES.indexOf(p.status);
            const next = PROJECT_STAGES[stageIdx + 1];
            return (
              <li key={p.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Chip tone={p.status === "已发布" ? "teal" : p.status === "待发布" ? "accent" : "dim"}>{p.status}</Chip>
                  {p.platform && <Chip>{p.platform}</Chip>}
                  {p.scheduledDate && <span className="text-xs text-[var(--dim)]">排期 {fmtDate(p.scheduledDate)}</span>}
                  {p.status === "已发布" && <span className="text-xs text-[var(--dim)]">播放 {fmtNum(p.views)} · 互动率 {engagementRate(p)}</span>}
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-5">{p.title}</p>
                {p.hook && <p className="mt-0.5 line-clamp-1 text-sm text-[var(--dim)]">钩子：{p.hook}</p>}
                <div className="mt-1 flex gap-1" aria-label={`进度 ${p.status}`}>
                  {PROJECT_STAGES.map((s, i) => (
                    <span key={s} className={`h-1 flex-1 rounded ${i <= stageIdx ? "bg-[var(--accent)]" : "bg-[var(--surface2)]"}`} />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {next && (
                    <PrimaryBtn disabled={advance.isPending} onClick={() => advance.mutate({
                      ...p, status: next,
                      publishedDate: next === "已发布" && !p.publishedDate ? todayStr() : p.publishedDate,
                    })}>推进到{next} →</PrimaryBtn>
                  )}
                  <GhostBtn onClick={() => setEditing({ ...p })}>编辑</GhostBtn>
                  <GhostBtn danger onClick={() => del.mutate(p.id)}>删除</GhostBtn>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ErrText error={advance.error || del.error} />
    </section>
  );
}

export function ProjectEditor({
  form, setForm, onSave, saving, error,
}: {
  form: ProjectForm; setForm: (f: ProjectForm | null) => void;
  onSave: () => void; saving: boolean; error: string;
}) {
  const set = (patch: Partial<ProjectForm>) => setForm({ ...form, ...patch });
  const numField = (label: string, key: "views" | "likes" | "comments" | "shares" | "favorites") => (
    <Labeled label={label}>
      <input aria-label={label} type="number" min={0} className="field"
        value={form[key] ?? ""} placeholder="未填"
        onChange={(e) => set({ [key]: e.target.value === "" ? null : Number(e.target.value) })} />
    </Labeled>
  );
  return (
    <EditorCard title={form.id ? "编辑项目" : "新项目"} onClose={() => setForm(null)}>
      <div className="space-y-3">
        <Labeled label="标题（必填）">
          <input aria-label="项目标题" className="field" value={form.title}
            onChange={(e) => set({ title: e.target.value })} placeholder="这条内容叫什么" />
        </Labeled>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Labeled label="状态">
            <select aria-label="项目状态" className="field" value={form.status} onChange={(e) => set({ status: e.target.value })}>
              {PROJECT_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Labeled>
          <Labeled label="平台">
            <select aria-label="发布平台" className="field" value={form.platform} onChange={(e) => set({ platform: e.target.value })}>
              <option value="">未定</option>
              {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Labeled>
          <Labeled label="排期日期">
            <input aria-label="排期日期" type="date" className="field" value={form.scheduledDate}
              onChange={(e) => set({ scheduledDate: e.target.value })} />
          </Labeled>
          <Labeled label="发布日期">
            <input aria-label="发布日期" type="date" className="field" value={form.publishedDate}
              onChange={(e) => set({ publishedDate: e.target.value })} />
          </Labeled>
        </div>
        <Labeled label="钩子（前 3 秒 / 标题钩子）">
          <input aria-label="钩子" className="field" value={form.hook} onChange={(e) => set({ hook: e.target.value })} />
        </Labeled>
        <Labeled label="脚本 / 口播稿">
          <textarea aria-label="脚本" className="field" rows={5} value={form.script}
            onChange={(e) => set({ script: e.target.value })} placeholder="逐段写：开场、演示、结论、引导" />
        </Labeled>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Labeled label="发布文案">
            <textarea aria-label="发布文案" className="field" rows={3} value={form.caption}
              onChange={(e) => set({ caption: e.target.value })} />
          </Labeled>
          <div className="space-y-3">
            <Labeled label="标签">
              <input aria-label="标签" className="field" value={form.tags} onChange={(e) => set({ tags: e.target.value })}
                placeholder="#AI工具 #大模型" />
            </Labeled>
            <Labeled label="拍摄备注">
              <input aria-label="拍摄备注" className="field" value={form.shootNotes}
                onChange={(e) => set({ shootNotes: e.target.value })} placeholder="机位、道具、录屏素材…" />
            </Labeled>
          </div>
        </div>
        {(form.caption || form.tags) && (
          <div className="flex items-center gap-2 text-sm text-[var(--dim)]">
            <span>发布时一键带走：</span>
            <CopyBtn text={[form.caption, form.tags].filter(Boolean).join("\n")} label="复制文案+标签" />
            {form.script && <CopyBtn text={form.script} label="复制脚本" />}
          </div>
        )}
        <fieldset className="rounded-lg border border-[var(--border)] p-3">
          <legend className="px-1 text-sm font-medium">复盘数据（发布后填）</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {numField("播放", "views")}{numField("点赞", "likes")}{numField("评论", "comments")}
            {numField("分享", "shares")}{numField("收藏", "favorites")}
          </div>
          <p className="mt-2 text-sm">互动率 <strong className="text-[var(--accent)]">{engagementRate(form as Project)}</strong>
            <span className="text-[var(--dim)]">（点赞+评论+分享+收藏 ÷ 播放）</span></p>
          <div className="mt-2">
            <Labeled label="复盘结论">
              <textarea aria-label="复盘结论" className="field" rows={2} value={form.reviewNote}
                onChange={(e) => set({ reviewNote: e.target.value })}
                placeholder="什么奏效了、下次改什么" />
            </Labeled>
          </div>
        </fieldset>
        <div className="flex gap-2">
          <PrimaryBtn disabled={saving || !form.title.trim()} onClick={onSave}>保存项目</PrimaryBtn>
          <GhostBtn onClick={() => setForm(null)}>取消</GhostBtn>
        </div>
        <ErrText error={error} />
      </div>
    </EditorCard>
  );
}

function CalendarZone({ data }: { data: Data }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const first = new Date(cursor.y, cursor.m, 1);
  const startOffset = (first.getDay() + 6) % 7; // 周一为首列
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) =>
      `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`),
  ];
  const byDate = useMemo(() => {
    const map = new Map<string, Project[]>();
    for (const p of data.projects) {
      const key = p.status === "已发布" ? p.publishedDate : p.scheduledDate;
      if (!key) continue;
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return map;
  }, [data.projects]);
  const unscheduled = data.projects.filter((p) => p.status !== "已发布" && !p.scheduledDate);
  const move = (delta: number) => {
    const d = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  return (
    <section>
      <SectionTitle extra={
        <span className="flex items-center gap-1">
          <GhostBtn onClick={() => move(-1)}>‹ 上月</GhostBtn>
          <span className="px-1 text-sm font-medium">{cursor.y} 年 {cursor.m + 1} 月</span>
          <GhostBtn onClick={() => move(1)}>下月 ›</GhostBtn>
        </span>
      }>内容日历</SectionTitle>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--dim)]">
        {["一", "二", "三", "四", "五", "六", "日"].map((d) => <div key={d} className="py-1">周{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <div key={`x${i}`} />;
          const items = byDate.get(date) ?? [];
          const isToday = date === todayStr();
          return (
            <div key={date}
              className={`min-h-16 rounded-md border p-1 ${isToday ? "border-[var(--accent)]" : "border-[var(--border)]"} bg-[var(--surface)]`}>
              <p className={`text-xs ${isToday ? "font-bold text-[var(--accent)]" : "text-[var(--dim)]"}`}>
                {Number(date.slice(8))}
              </p>
              {items.map((p) => (
                <p key={p.id} title={p.title}
                  className={`mt-0.5 truncate rounded px-1 py-0.5 text-[11px] leading-4 ${
                    p.status === "已发布" ? "bg-[var(--teal)] text-white" : "bg-[var(--surface2)]"
                  }`}>
                  {p.title}
                </p>
              ))}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">绿底为已发布（按发布日），灰底为排期中（按排期日）。在创作区编辑项目可改日期。</p>
      {unscheduled.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-semibold">未排期项目（{unscheduled.length}）</h3>
          <ul className="space-y-1.5">
            {unscheduled.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-sm">
                <Chip>{p.status}</Chip><span className="truncate">{p.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ReviewZone({ data }: { data: Data }) {
  const published = data.projects.filter((p) => p.status === "已发布");
  const [editing, setEditing] = useState<ProjectForm | null>(null);
  const save = useAct(
    (args: Parameters<typeof api.saveProject>[0]) => api.saveProject(args),
    () => setEditing(null),
  );
  const withViews = published.filter((p) => p.views);
  const avgRate = withViews.length
    ? (withViews.reduce((s, p) => s + ((p.likes ?? 0) + (p.comments ?? 0) + (p.shares ?? 0) + (p.favorites ?? 0)) / (p.views ?? 1), 0) / withViews.length * 100).toFixed(1)
    : null;
  return (
    <section>
      <SectionTitle>发布复盘</SectionTitle>
      {published.length === 0 ? (
        <Empty text="还没有已发布内容。项目推进到「已发布」后，在这里填播放与互动数据。" />
      ) : (
        <>
          <p className="mb-3 text-sm text-[var(--dim)]">
            已发布 {published.length} 条
            {avgRate && <> · 平均互动率 <strong className="text-[var(--accent)]">{avgRate}%</strong>（{withViews.length} 条有播放数据）</>}
          </p>
          {editing && (
            <div className="mb-4">
              <ProjectEditor form={editing} setForm={setEditing} saving={save.isPending}
                error={save.error} onSave={() => save.mutate({ ...editing, id: editing.id || undefined })} />
            </div>
          )}
          <ul className="space-y-2">
            {published.map((p) => (
              <li key={p.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <p className="text-sm font-semibold">{p.title}</p>
                  <span className="text-xs text-[var(--dim)]">
                    {[p.platform, p.publishedDate && fmtDate(p.publishedDate)].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <p className="mt-1 text-sm tabular-nums">
                  播放 {fmtNum(p.views)} · 赞 {fmtNum(p.likes)} · 评 {fmtNum(p.comments)} ·
                  分享 {fmtNum(p.shares)} · 藏 {fmtNum(p.favorites)} ·
                  互动率 <strong className="text-[var(--accent)]">{engagementRate(p)}</strong>
                </p>
                {p.reviewNote
                  ? <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--dim)]">{p.reviewNote}</p>
                  : <p className="mt-1 text-sm text-[var(--accent)]">还没写复盘结论</p>}
                <div className="mt-2">
                  <GhostBtn onClick={() => setEditing({ ...p })}>填数据 / 写复盘</GhostBtn>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* ---------------- 选题雷达 ---------------- */

const HOT_LISTS = [
  { name: "微博热搜", url: "https://s.weibo.com/top/summary" },
  { name: "百度热搜", url: "https://top.baidu.com/board?tab=realtime" },
  { name: "B站排行榜", url: "https://www.bilibili.com/v/popular/rank/all" },
  { name: "知乎热榜", url: "https://www.zhihu.com/hot" },
  { name: "抖音热榜", url: "https://www.douyin.com/hot" },
];

export function RadarView({ data }: { data: Data }) {
  const [filter, setFilter] = useState("待筛选");
  const [linkUrl, setLinkUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState({ title: "", platform: "", category: "", priority: "中" });
  const refresh = useAct(
    () => api.refreshRadar({}),
    (res) => setMsg(res.error
      ? `收集完成：新增 ${res.added} 条，跳过重复 ${res.skipped} 条。部分查询失败：${res.error}`
      : `收集完成：新增 ${res.added} 条，跳过重复 ${res.skipped} 条。`),
  );
  const importLink = useAct(
    (u: string) => api.importLink({ url: u, target: "radar" }),
    (res) => { setLinkUrl(""); setMsg(res.fetched ? `已生成草稿卡：${res.title}` : "没抓到标题，已按链接生成草稿卡，可在下方编辑补充。"); },
  );
  const addManual = useAct(
    (args: Parameters<typeof api.saveRadarItem>[0]) => api.saveRadarItem(args),
    () => setManual({ title: "", platform: "", category: "", priority: "中" }),
  );
  const decide = useAct((args: Parameters<typeof api.radarDecide>[0]) => api.radarDecide(args));
  const del = useAct((id: number) => api.deleteRadarItem({ id }));

  const counts = {
    待筛选: data.radar.filter((r) => r.status === "待筛选").length,
    已转选题: data.radar.filter((r) => r.status === "已转选题").length,
    已舍弃: data.radar.filter((r) => r.status === "已舍弃").length,
  };
  const visible = data.radar.filter((r) => filter === "全部" || r.status === filter);
  const refreshedAt = data.meta.radar_refreshed_at;

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle extra={
          <PrimaryBtn disabled={refresh.isPending} onClick={() => refresh.mutate(undefined)}>
            {refresh.isPending ? "收集中…" : "立即收集"}
          </PrimaryBtn>
        }>选题雷达</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          每天早晨自动扫一轮 AI 热点（大模型动态 / AI 工具 / AI 视频生图），与选题库、已发布内容自动去重标注。
          {refreshedAt
            ? `上次收集：${new Date(refreshedAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}，新增 ${data.meta.radar_last_added ?? 0} 条。`
            : "尚未收集过，点「立即收集」跑第一轮。"}
        </p>
        {msg && <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm">{msg}</p>}
        <ErrText error={refresh.error} />

        <div className="mt-4 space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex gap-2">
            <input aria-label="粘贴链接生成雷达草稿" className="field flex-1" value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)} placeholder="粘贴链接，自动生成草稿卡" />
            <PrimaryBtn disabled={importLink.isPending || !linkUrl.trim()} onClick={() => importLink.mutate(linkUrl.trim())}>
              {importLink.isPending ? "抓取中…" : "生成草稿"}
            </PrimaryBtn>
          </div>
          <ErrText error={importLink.error} />
          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--dim)]">公开榜单入口（打开看榜，挑中后粘贴链接或手动录入）</p>
            <div className="flex flex-wrap gap-1.5">
              {HOT_LISTS.map((h) => (
                <a key={h.name} href={h.url} target="_blank" rel="noreferrer"
                  className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm">
                  {h.name} ↗
                </a>
              ))}
            </div>
          </div>
          <details>
            <summary className="cursor-pointer text-sm text-[var(--dim)]">手动录入热点</summary>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input aria-label="热点标题" className="field sm:col-span-2" value={manual.title}
                onChange={(e) => setManual({ ...manual, title: e.target.value })} placeholder="热点标题（必填）" />
              <select aria-label="来源平台" className="field" value={manual.platform}
                onChange={(e) => setManual({ ...manual, platform: e.target.value })}>
                <option value="">来源平台</option>
                {[...PLATFORMS, "微博", "知乎", "百度"].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <div className="flex gap-2">
                <input aria-label="分类" className="field flex-1" value={manual.category}
                  onChange={(e) => setManual({ ...manual, category: e.target.value })} placeholder="分类" />
                <select aria-label="优先级" className="field w-24" value={manual.priority}
                  onChange={(e) => setManual({ ...manual, priority: e.target.value })}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}优先</option>)}
                </select>
              </div>
            </div>
            <div className="mt-2">
              <PrimaryBtn disabled={addManual.isPending || !manual.title.trim()} onClick={() => addManual.mutate({
                title: manual.title.trim(), platform: manual.platform, category: manual.category,
                priority: manual.priority, url: "", source: manual.platform, snippet: "",
              })}>录入雷达</PrimaryBtn>
              <ErrText error={addManual.error} />
            </div>
          </details>
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(["待筛选", "已转选题", "已舍弃", "全部"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${filter === s ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              {s}{s !== "全部" && ` ${counts[s]}`}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <Empty text={filter === "待筛选" ? "待筛选区空着。点「立即收集」扫一轮，或粘贴链接生成草稿。" : "这一栏还没有条目。"} />
        ) : (
          <ul className="space-y-2">
            {visible.map((r) => (
              <RadarCard key={r.id} r={r}
                onStar={() => decide.mutate({ id: r.id, decision: "star", reason: "" })}
                onDiscard={(reason) => decide.mutate({ id: r.id, decision: "discard", reason })}
                onRestore={() => decide.mutate({ id: r.id, decision: "restore", reason: "" })}
                onDelete={() => del.mutate(r.id)}
              />
            ))}
          </ul>
        )}
        <ErrText error={decide.error || del.error} />
      </section>
    </div>
  );
}

function RadarCard({
  r, onStar, onDiscard, onRestore, onDelete,
}: {
  r: RadarItem; onStar: () => void; onDiscard: (reason: string) => void;
  onRestore: () => void; onDelete: () => void;
}) {
  const [discarding, setDiscarding] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <li className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {r.category && <Chip tone="teal">{r.category}</Chip>}
        <Chip tone={r.priority === "高" ? "accent" : "dim"}>{r.priority}优先</Chip>
        <span className="text-xs text-[var(--dim)]">
          {[r.platform, r.source, `${r.origin}收集`, fmtDate(new Date(r.createdAt).toISOString().slice(0, 10))]
            .filter(Boolean).join(" · ")}
        </span>
      </div>
      <p className="mt-1.5 text-sm font-medium leading-5">{r.title}</p>
      {r.snippet && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{r.snippet}</p>}
      {r.dupNote && <p className="mt-1 text-sm text-[var(--danger)]">⚠ {r.dupNote}，转选题前请确认角度不同。</p>}
      {r.status === "已舍弃" && r.discardReason && (
        <p className="mt-1 text-sm text-[var(--dim)]">舍弃原因：{r.discardReason}</p>
      )}
      {discarding ? (
        <div className="mt-2 flex gap-2">
          <input aria-label="舍弃原因" className="field flex-1" value={reason}
            onChange={(e) => setReason(e.target.value)} placeholder="为什么舍弃（记下来，下次避开）" />
          <PrimaryBtn onClick={() => { onDiscard(reason); setDiscarding(false); }}>确认舍弃</PrimaryBtn>
          <GhostBtn onClick={() => setDiscarding(false)}>取消</GhostBtn>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          {r.status === "待筛选" && (
            <>
              <PrimaryBtn onClick={onStar}>★ 转入选题库</PrimaryBtn>
              <GhostBtn onClick={() => setDiscarding(true)}>舍弃</GhostBtn>
            </>
          )}
          {r.status !== "待筛选" && <GhostBtn onClick={onRestore}>恢复待筛选</GhostBtn>}
          {r.url && <a className="self-center text-sm text-[var(--accent)] underline" href={r.url} target="_blank" rel="noreferrer">来源 ↗</a>}
          <GhostBtn danger onClick={onDelete}>删除</GhostBtn>
        </div>
      )}
    </li>
  );
}
