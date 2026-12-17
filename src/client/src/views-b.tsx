import { useState } from "react";
import { api } from "./api";
import {
Chip, Empty, ErrText, GhostBtn, PrimaryBtn, SectionTitle,
fmtDate, todayStr, useAct, useInvalidate, type Data,
} from "./lib";

/* ---------------- 时间线待办 ---------------- */

export function TodosView({ data }: { data: Data }) {
  const [date, setDate] = useState(todayStr());
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const add = useAct(
    (args: Parameters<typeof api.saveTodo>[0]) => api.saveTodo(args),
    () => { setTitle(""); setTime(""); setNote(""); },
  );
  const update = useAct((args: Parameters<typeof api.saveTodo>[0]) => api.saveTodo(args));
  const del = useAct((id: number) => api.deleteTodo({ id }));

  const dayTodos = data.todos.filter((t) => t.date === date);
  const yesterdayOpen = data.todos.filter((t) => t.date < todayStr() && t.status !== "已完成");
  const invalidate = useInvalidate();
  const carryOver = async () => {
    for (const t of yesterdayOpen) {
      await api.saveTodo({ id: t.id, title: t.title, date: todayStr(), time: t.time, status: "待办", note: t.note });
    }
    setMsg(`已把 ${yesterdayOpen.length} 条未完成任务挪到今天。`);
    invalidate();
  };

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>时间线待办</SectionTitle>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <h3 className="text-sm font-semibold">晨间整理</h3>
          <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
            今天 {data.todos.filter((t) => t.date === todayStr() && t.status !== "已完成").length} 项未完成；
            往日积压 {yesterdayOpen.length} 项。
            {data.radar.filter((r) => r.status === "待筛选").length > 0 &&
              `雷达还有 ${data.radar.filter((r) => r.status === "待筛选").length} 条待筛选。`}
          </p>
          {yesterdayOpen.length > 0 && (
            <div className="mt-2">
              <GhostBtn onClick={() => void carryOver()}>把积压任务挪到今天</GhostBtn>
            </div>
          )}
          {msg && <p className="mt-2 text-sm text-[var(--teal)]">{msg}</p>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {([["今天", todayStr()], ["明天", todayStr(1)], ["后天", todayStr(2)]] as const).map(([label, d]) => (
            <button key={label} type="button" aria-pressed={date === d} onClick={() => setDate(d)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${date === d ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
          <input aria-label="选择日期" type="date" className="field w-40" value={date}
            onChange={(e) => setDate(e.target.value)} />
          <span className="text-sm text-[var(--dim)]">{fmtDate(date)}</span>
        </div>
      </section>

      <section>
        {dayTodos.length === 0 ? <Empty text={`${fmtDate(date)}还没有任务，在下面添加。`} /> : (
          <ol className="relative ml-2 space-y-0 border-l-2 border-[var(--border)]">
            {dayTodos.map((t) => (
              <li key={t.id} className="relative pb-4 pl-6">
                <span className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 ${
                  t.status === "已完成" ? "border-[var(--teal)] bg-[var(--teal)]"
                    : t.status === "进行中" ? "border-[var(--accent)] bg-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                }`} />
                <p className="text-xs tabular-nums text-[var(--dim)]">{t.time || "未定时间"}</p>
                <p className={`text-sm font-medium ${t.status === "已完成" ? "text-[var(--dim)] line-through" : ""}`}>{t.title}</p>
                {t.note && <p className="text-sm text-[var(--dim)]">{t.note}</p>}
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {t.status === "待办" && (
                    <PrimaryBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "进行中", note: t.note })}>
                      开始
                    </PrimaryBtn>
                  )}
                  {t.status !== "已完成" && (
                    <GhostBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "已完成", note: t.note })}>
                      完成
                    </GhostBtn>
                  )}
                  {t.status === "已完成" && (
                    <GhostBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "待办", note: t.note })}>
                      恢复
                    </GhostBtn>
                  )}
                  <GhostBtn danger onClick={() => del.mutate(t.id)}>删除</GhostBtn>
                </div>
              </li>
            ))}
          </ol>
        )}
        <ErrText error={update.error || del.error} />
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <h3 className="mb-2 text-sm font-semibold">添加任务到 {fmtDate(date)}</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_8rem]">
          <input aria-label="任务标题" className="field" value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="要做什么（必填）" />
          <input aria-label="任务时间" type="time" className="field" value={time}
            onChange={(e) => setTime(e.target.value)} />
          <input aria-label="任务备注" className="field sm:col-span-2" value={note}
            onChange={(e) => setNote(e.target.value)} placeholder="备注（可选）" />
        </div>
        <div className="mt-2">
          <PrimaryBtn disabled={add.isPending || !title.trim()} onClick={() => add.mutate({
            title: title.trim(), date, time, status: "待办", note,
          })}>添加任务</PrimaryBtn>
          <ErrText error={add.error} />
        </div>
      </section>
    </div>
  );
}

/* ---------------- 灵感收藏箱 ---------------- */

export function InboxView({ data }: { data: Data }) {
  const [linkUrl, setLinkUrl] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const [msg, setMsg] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const importLink = useAct(
    (u: string) => api.importLink({ url: u, target: "inspiration" }),
    (res) => { setLinkUrl(""); setMsg(res.fetched ? `已收藏：${res.title}` : "没抓到标题，已按链接收藏，可补备注。"); },
  );
  const add = useAct(
    (args: Parameters<typeof api.saveInspiration>[0]) => api.saveInspiration(args),
    () => { setTitle(""); setNote(""); setTags(""); },
  );
  const convert = useAct((id: number) => api.convertInspiration({ id }),
    () => setMsg("已转入选题库，去流水线选题区看。"));
  const del = useAct((id: number) => api.deleteInspiration({ id }));
  const allTags = Array.from(new Set(
    data.inspirations.flatMap((i) => i.tags.split(/[,，\s]+/).filter(Boolean)),
  ));
  const visible = data.inspirations.filter(
    (i) => !tagFilter || i.tags.split(/[,，\s]+/).includes(tagFilter),
  );
  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>灵感收藏箱</SectionTitle>
        <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex gap-2">
            <input aria-label="粘贴链接收藏" className="field flex-1" value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)} placeholder="粘贴链接，自动抓标题收藏" />
            <PrimaryBtn disabled={importLink.isPending || !linkUrl.trim()} onClick={() => importLink.mutate(linkUrl.trim())}>
              {importLink.isPending ? "抓取中…" : "收藏"}
            </PrimaryBtn>
          </div>
          {msg && <p className="text-sm text-[var(--teal)]">{msg}</p>}
          <ErrText error={importLink.error} />
          <details>
            <summary className="cursor-pointer text-sm text-[var(--dim)]">手动记一条灵感</summary>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input aria-label="灵感标题" className="field" value={title}
                onChange={(e) => setTitle(e.target.value)} placeholder="标题" />
              <input aria-label="灵感标签" className="field" value={tags}
                onChange={(e) => setTags(e.target.value)} placeholder="标签，空格分隔" />
              <textarea aria-label="灵感备注" className="field sm:col-span-2" rows={2} value={note}
                onChange={(e) => setNote(e.target.value)} placeholder="为什么值得记、能变成什么内容" />
            </div>
            <div className="mt-2">
              <PrimaryBtn disabled={add.isPending || (!title.trim() && !note.trim())} onClick={() => add.mutate({
                title: title.trim(), url: "", note, tags,
              })}>记下来</PrimaryBtn>
              <ErrText error={add.error} />
            </div>
          </details>
        </div>
        {allTags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!tagFilter} onClick={() => setTagFilter("")}
              className={`rounded-full px-3 py-1 text-xs ${!tagFilter ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              全部
            </button>
            {allTags.map((t) => (
              <button key={t} type="button" aria-pressed={tagFilter === t} onClick={() => setTagFilter(t)}
                className={`rounded-full px-3 py-1 text-xs ${tagFilter === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
                #{t}
              </button>
            ))}
          </div>
        )}
      </section>
      <section>
        {visible.length === 0 ? <Empty text="收藏箱空着。刷到好帖子、好案例，先丢进来再说。" /> : (
          <ul className="space-y-2">
            {visible.map((i) => (
              <li key={i.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {i.converted === 1 && <Chip tone="teal">已转选题</Chip>}
                  {i.tags.split(/[,，\s]+/).filter(Boolean).map((t) => <Chip key={t}>#{t}</Chip>)}
                  <span className="text-xs text-[var(--dim)]">{fmtDate(new Date(i.createdAt).toISOString().slice(0, 10))}</span>
                </div>
                <p className="mt-1.5 text-sm font-medium leading-5">{i.title || i.url || "（无标题）"}</p>
                {i.note && <p className="mt-1 line-clamp-3 text-sm text-[var(--dim)]">{i.note}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {i.converted === 0 && <PrimaryBtn onClick={() => convert.mutate(i.id)}>转选题 →</PrimaryBtn>}
                  {i.url && <a className="self-center text-sm text-[var(--accent)] underline" href={i.url} target="_blank" rel="noreferrer">原链接 ↗</a>}
                  <GhostBtn danger onClick={() => del.mutate(i.id)}>删除</GhostBtn>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrText error={convert.error || del.error} />
      </section>
    </div>
  );
}

