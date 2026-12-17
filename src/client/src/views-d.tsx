import { useState } from "react";
import { api } from "./api";
import {
Chip, CopyBtn, ErrText, GhostBtn, PrimaryBtn, SectionTitle,
moduleRecords, recData, todayStr, useAct, type Data,
} from "./lib";

function useSaveRecord(onDone?: () => void) {
  return useAct((args: Parameters<typeof api.saveRecord>[0]) => api.saveRecord(args), onDone);
}
function useDeleteRecord() {
  return useAct((id: number) => api.deleteRecord({ id }));
}

/* ---------------- 播客工作室 ---------------- */

const PODCAST_STAGES = ["选题", "调研", "脚本"];
const AUDIO_STATES = ["未录制", "录制中", "剪辑中", "已发布"];
interface PodcastData { notes?: string; script?: string; audioStatus?: string }

export function PodcastView({ data }: { data: Data }) {
  const [title, setTitle] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ notes: "", script: "", audioStatus: "未录制" });
  const save = useSaveRecord(() => setTitle(""));
  const update = useSaveRecord(() => setEditingId(null));
  const del = useDeleteRecord();
  const items = moduleRecords(data, "podcast");

  const move = (r: (typeof items)[number], stage: string) =>
    update.mutate({ id: r.id, module: r.module, title: r.title, status: stage, date: r.date, amount: null, data: r.data });

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>播客工作室</SectionTitle>
        <div className="flex gap-2">
          <input aria-label="播客选题" className="field flex-1" value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="新一期选题" />
          <PrimaryBtn disabled={save.isPending || !title.trim()} onClick={() => save.mutate({
            module: "podcast", title: title.trim(), status: "选题", date: todayStr(), amount: null,
            data: JSON.stringify({ notes: "", script: "", audioStatus: "未录制" }),
          })}>加入选题栏</PrimaryBtn>
        </div>
        <ErrText error={save.error} />
      </section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PODCAST_STAGES.map((stage) => (
          <section key={stage}>
            <h3 className="font-serif-cn mb-2 border-b-2 border-[var(--ink)] pb-1 font-bold">
              {stage} <span className="text-sm font-normal text-[var(--dim)]">{items.filter((i) => i.status === stage).length}</span>
            </h3>
            <ul className="space-y-2">
              {items.filter((i) => i.status === stage).map((r) => {
                const d = recData<PodcastData>(r);
                const nextStage = PODCAST_STAGES[PODCAST_STAGES.indexOf(stage) + 1];
                return (
                  <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-sm font-semibold leading-5">{r.title}</p>
                    <p className="mt-1"><Chip tone={d.audioStatus === "已发布" ? "teal" : "dim"}>音频：{d.audioStatus ?? "未录制"}</Chip></p>
                    {d.notes && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{d.notes}</p>}
                    {editingId === r.id ? (
                      <div className="mt-2 space-y-2">
                        <textarea aria-label="调研笔记" className="field" rows={3} value={draft.notes}
                          onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="调研笔记 / 资料链接" />
                        <textarea aria-label="播客脚本" className="field" rows={4} value={draft.script}
                          onChange={(e) => setDraft({ ...draft, script: e.target.value })} placeholder="脚本 / 提纲" />
                        <select aria-label="音频状态" className="field" value={draft.audioStatus}
                          onChange={(e) => setDraft({ ...draft, audioStatus: e.target.value })}>
                          {AUDIO_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <div className="flex gap-2">
                          <PrimaryBtn disabled={update.isPending} onClick={() => update.mutate({
                            id: r.id, module: r.module, title: r.title, status: r.status, date: r.date, amount: null,
                            data: JSON.stringify(draft),
                          })}>保存</PrimaryBtn>
                          <GhostBtn onClick={() => setEditingId(null)}>取消</GhostBtn>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {nextStage && <PrimaryBtn onClick={() => move(r, nextStage)}>→ {nextStage}</PrimaryBtn>}
                        <GhostBtn onClick={() => {
                          setEditingId(r.id);
                          setDraft({ notes: d.notes ?? "", script: d.script ?? "", audioStatus: d.audioStatus ?? "未录制" });
                        }}>编辑</GhostBtn>
                        {d.script && <CopyBtn text={d.script} label="复制脚本" />}
                        <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                      </div>
                    )}
                  </li>
                );
              })}
              {items.filter((i) => i.status === stage).length === 0 && (
                <li className="rounded-lg border border-dashed border-[var(--border)] px-3 py-4 text-center text-sm text-[var(--dim)]">空</li>
              )}
            </ul>
          </section>
        ))}
      </div>
      <ErrText error={update.error || del.error} />
    </div>
  );
}

