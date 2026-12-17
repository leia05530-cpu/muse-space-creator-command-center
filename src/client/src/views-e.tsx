import { useState } from "react";
import { api } from "./api";
import { ErrText, GhostBtn, Labeled, PLATFORMS, PrimaryBtn, useAct, type Data, type TabId } from "./lib";

/* ---------------- 首次使用引导 ---------------- */

export function Onboarding({ go}: { go: (t: TabId) => void}) {
const [nickname, setNickname] = useState("");
const [positioning, setPositioning] = useState("");
const [platforms, setPlatforms] = useState<string[]>([]);
const [hint, setHint] = useState("");
const complete = useAct(
(args: Parameters<typeof api.completeOnboarding>[0]) => api.completeOnboarding(args),
() => go("home"),
);
const skip = useAct(
() => api.saveSetting({ key: "onboarded", value: "1"}),
() => go("home"),
);
const seed = useAct(() => api.seedExamples({}));

const togglePlatform = (p: string) =>
setPlatforms(platforms.includes(p)? platforms.filter((x) => x!== p): [...platforms, p]);

const start = async (withExamples: boolean) => {
if (!nickname.trim() &&!positioning.trim() && platforms.length === 0) {
setHint("至少填一项（昵称、定位或主平台），或者点「先逛逛」跳过。");
return;
}
setHint("");
if (withExamples) await seed.mutateAsync(undefined);
complete.mutate({
accountName: nickname.trim(),
positioning: positioning.trim(),
platforms: platforms.join(" + "),
});
};

return (
<div className="fixed inset-0 z-30 overflow-y-auto bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="首次使用引导">
<div className="mx-auto my-8 w-full max-w-lg rounded-2xl border-2 border-[var(--ink)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-xl">
<p className="text-sm text-[var(--dim)]">欢迎来到</p>
<h2 className="font-serif-cn mt-0.5 text-3xl font-black leading-tight">创作者指挥中心</h2>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">
给所有创作者的指挥台：今日作战图、创作流水线、选题雷达、灵感收藏、时间线待办与播客工作室都在一处。
先花半分钟填你自己的信息，之后随时能在创作流水线里改。
</p>
<div className="mt-4 space-y-3">
<Labeled label="你的昵称 / 账号名">
<input aria-label="你的昵称" className="field" value={nickname}
onChange={(e) => setNickname(e.target.value)} placeholder="例如：小林的 AI 实验室" />
</Labeled>
<Labeled label="账号定位（一句话）">
<input aria-label="账号定位" className="field" value={positioning}
onChange={(e) => setPositioning(e.target.value)} placeholder="例如：讲清 AI 工具与视频玩法的博主" />
</Labeled>
<div>
<span className="mb-1.5 block text-xs font-medium text-[var(--dim)]">主平台（可多选）</span>
<div className="flex flex-wrap gap-1.5">
{PLATFORMS.map((p) => (
<button key={p} type="button" aria-pressed={platforms.includes(p)} onClick={() => togglePlatform(p)}
className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
platforms.includes(p)
? "bg-[var(--accent)] text-[var(--on-accent)]"
: "border border-[var(--border)] text-[var(--dim)]"
}`}>
{p}
</button>
))}
</div>
</div>
</div>
{hint && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{hint}</p>}
<ErrText error={complete.error || skip.error || seed.error} />
<div className="mt-5 flex flex-wrap gap-2">
<PrimaryBtn disabled={complete.isPending || seed.isPending} onClick={() => void start(false)}>
保存并开始
</PrimaryBtn>
<GhostBtn disabled={complete.isPending || seed.isPending} onClick={() => void start(true)}>
{seed.isPending? "载入中…": "载入示例数据看看"}
</GhostBtn>
<GhostBtn disabled={skip.isPending} onClick={() => skip.mutate(undefined)}>
先逛逛，跳过
</GhostBtn>
</div>
<p className="mt-3 text-xs leading-5 text-[var(--dim)]">
示例数据都标着【示例】，看懂用法后可在指挥中心底部一键清空，不影响你自己的内容。
你的数据只存在你自己的空间里。
</p>
</div>
</div>
);
}


/* ---------------- 示例数据管理（指挥中心底部） ---------------- */

export function ExamplesCard({ data }: { data: Data }) {
  const [msg, setMsg] = useState("");
  const seed = useAct(() => api.seedExamples({}),
    (res) => setMsg(res.added ? `已载入 ${res.added} 条【示例】数据，去各模块看看。` : "示例数据已经在了，没有重复载入。"));
  const clear = useAct(() => api.clearExamples({}),
    (res) => setMsg(res.removed ? `已清空 ${res.removed} 条示例数据。` : "没有示例数据可清空。"));
  const hasExamples = [...data.topics, ...data.projects, ...data.todos, ...data.inspirations, ...data.materials]
    .some((x) => x.title.startsWith("【示例】"))
    || data.records.some((r) => r.title.startsWith("【示例】"));
  return (
    <section className="rounded-lg border border-dashed border-[var(--border)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[var(--dim)]">
          {hasExamples ? "当前有【示例】数据，看懂用法后可一键清空。" : "想先看看各模块怎么用？可载入带【示例】标记的演示数据。"}
        </p>
        {hasExamples
          ? <GhostBtn danger disabled={clear.isPending} onClick={() => clear.mutate(undefined)}>{clear.isPending ? "清空中…" : "清空示例数据"}</GhostBtn>
          : <GhostBtn disabled={seed.isPending} onClick={() => seed.mutate(undefined)}>{seed.isPending ? "载入中…" : "载入示例数据"}</GhostBtn>}
      </div>
      {msg && <p role="status" className="mt-2 text-sm text-[var(--teal)]">{msg}</p>}
      <ErrText error={seed.error || clear.error} />
    </section>
  );
}
