import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import type { TabId } from "./lib";
import { HomeView, PipelineView, RadarView } from "./views-a";
import { InboxView, TodosView } from "./views-b";
import { PodcastView } from "./views-d";
import { ExamplesCard, Onboarding } from "./views-e";

const GROUPS: { name: string; tabs: { id: TabId; label: string }[] }[] = [
  {
    name: "指挥中心",
    tabs: [
      { id: "home", label: "今日作战图" },
      { id: "todos", label: "时间线待办" },
    ],
  },
  {
    name: "创作",
    tabs: [
      { id: "pipeline", label: "创作流水线" },
      { id: "radar", label: "选题雷达" },
      { id: "inbox", label: "灵感收藏箱" },
      { id: "podcast", label: "播客工作室" },
    ],
  },
];

const PRIMARY: { id: TabId; label: string }[] = [
  { id: "home", label: "指挥" },
  { id: "pipeline", label: "流水线" },
  { id: "radar", label: "雷达" },
  { id: "todos", label: "待办" },
  { id: "inbox", label: "灵感" },
  { id: "podcast", label: "播客" },
];

export function App() {
  const [tab, setTab] = useState<TabId>("home");
  const query = useQuery({ queryKey: ["bootstrap"], queryFn: () => api.bootstrap({}) });
  const data = query.data;

  const go = (t: TabId) => {
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="mx-auto flex max-w-6xl">
        <aside className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col overflow-y-auto border-r border-[var(--border)] px-3 py-6 md:flex">
          <p className="font-serif-cn px-2 text-lg font-black leading-tight">创作者<br />指挥中心</p>
          <nav aria-label="模块导航" className="mt-5 space-y-4">
            {GROUPS.map((g) => (
              <div key={g.name}>
                <p className="px-3 text-[11px] font-semibold tracking-widest text-[var(--dim)]">{g.name}</p>
                <div className="mt-1 space-y-0.5">
                  {g.tabs.map((t) => (
                    <button
                      key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined}
                      onClick={() => go(t.id)}
                      className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-medium ${
                        tab === t.id ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--dim)] hover:bg-[var(--surface2)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <p className="mt-auto px-2 pt-4 text-xs leading-5 text-[var(--dim)]">
            选题、流水线、待办都在一处；数据只存你自己的空间。
          </p>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12">
          {query.isPending && <p className="py-16 text-center text-sm text-[var(--dim)]">正在打开指挥中心…</p>}
          {query.error && (
            <div className="py-16 text-center">
              <p className="text-sm text-[var(--danger)]">数据加载失败：{String(query.error)}</p>
              <button type="button" onClick={() => query.refetch()}
                className="mt-3 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]">
                重试
              </button>
            </div>
          )}
          {data && tab === "home" && (
            <div className="space-y-7">
              <HomeView data={data} go={go} />
              <ExamplesCard data={data} />
            </div>
          )}
          {data && tab === "pipeline" && <PipelineView data={data} />}
          {data && tab === "radar" && <RadarView data={data} />}
          {data && tab === "inbox" && <InboxView data={data} />}
          {data && tab === "todos" && <TodosView data={data} />}
          {data && tab === "podcast" && <PodcastView data={data} />}
        </main>
      </div>

      {data && data.meta.onboarded !== "1" && !data.profile.accountName && !data.profile.positioning && (
        <Onboarding go={go} />
      )}

      <nav
        aria-label="模块导航"
        className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] md:hidden"
      >
        <div className="grid grid-cols-6">
          {PRIMARY.map((t) => (
            <button
              key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined}
              onClick={() => go(t.id)}
              className={`py-2.5 text-sm font-medium ${tab === t.id ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
