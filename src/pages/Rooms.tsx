import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { DoorOpen, BookOpen, ArrowRight } from "lucide-react";
import PageHeader from "@/components/premium/PageHeader";
import EmptyState from "@/components/premium/EmptyState";

type RoomInfo = { tone: "success" | "warning" | "primary" | "muted"; badge: string; detail: string; step: number | null; done: number; total: number };

export default function Rooms() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [rooms, setRooms] = useState<any[]>([]);
  const [infos, setInfos] = useState<Record<string, RoomInfo>>({});

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("rooms")
        .select("*, groups(name, module_id, modules(name))")
        .order("created_at", { ascending: false });
      if (!data) return;
      setRooms(data);
      const ids = data.map((r: any) => r.id);
      if (ids.length === 0) return;
      const [scRes, seRes] = await Promise.all([
        supabase.from("room_scenarios").select("id, room_id, label, sort_order").in("room_id", ids),
        supabase.from("tutorial_sessions").select("room_id, room_scenario_id, label, current_step, status, ended_at, started_at").in("room_id", ids),
      ]);
      const scenarios = scRes.data || [];
      const sessions = seRes.data || [];
      const out: Record<string, RoomInfo> = {};
      for (const room of data as any[]) {
        const rs = scenarios.filter((x) => x.room_id === room.id);
        const ss = sessions.filter((x) => x.room_id === room.id);
        const isEnded = (x: any) => x.status === "ended" || !!x.ended_at;
        const active = ss
          .filter((x) => !isEnded(x))
          .sort((a, b) => (b.started_at || "").localeCompare(a.started_at || ""))[0];
        const doneIds = new Set(ss.filter(isEnded).map((x) => x.room_scenario_id));
        const total = rs.length;
        const done = rs.filter((x) => doneIds.has(x.id)).length;
        let info: RoomInfo;
        if (room.status === "ended") {
          info = { tone: "muted", badge: t("rooms.ended"), detail: total > 0 ? t("rooms.scenariosDone", { done, total, defaultValue: `${done} de ${total} cenários concluídos` }) : "", step: null, done, total };
        } else if (active) {
          info = { tone: "success", badge: t("rooms.active"), detail: `${active.label || "P1"} · ${t("rooms.step")} ${active.current_step ?? 1} ${t("rooms.ofSteps", { defaultValue: "de 7" })}`, step: active.current_step ?? 1, done, total };
        } else if (total > 0 && done >= total) {
          info = { tone: "primary", badge: t("rooms.allDone", { defaultValue: "Cenários concluídos" }), detail: t("rooms.scenariosDone", { done, total, defaultValue: `${done} de ${total} cenários concluídos` }), step: null, done, total };
        } else if (done > 0) {
          info = { tone: "warning", badge: t("rooms.between", { defaultValue: "Entre cenários" }), detail: t("rooms.scenariosDone", { done, total, defaultValue: `${done} de ${total} cenários concluídos` }), step: null, done, total };
        } else {
          info = { tone: "warning", badge: t("rooms.waiting", { defaultValue: "Aguardando início" }), detail: total > 0 ? t("rooms.scenariosReady", { total, defaultValue: `${total} cenário${total !== 1 ? "s" : ""} na sala` }) : t("rooms.noScenarioYet", { defaultValue: "Sem cenário ainda" }), step: null, done, total };
        }
        out[room.id] = info;
      }
      setInfos(out);
    })();
  }, [user, t]);

  const toneClass = {
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    primary: "bg-primary/10 text-primary",
    muted: "bg-muted text-muted-foreground",
  } as const;

  return (
    <Layout>
      <div className="flex-1 overflow-auto p-6 lg:p-8">
        <PageHeader className="mb-6" title={t("rooms.title")} />

        {rooms.length === 0 ? (
          <EmptyState icon={BookOpen} title={t("rooms.noRooms")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const group = room.groups as any;
              const moduleName = group?.modules?.name as string | undefined;
              const groupName = group?.name || t("rooms.group");
              const info: RoomInfo = infos[room.id] ?? {
                tone: room.status === "active" ? "success" : "muted",
                badge: room.status === "active" ? t("rooms.active") : t("rooms.ended"),
                detail: "", step: null, done: 0, total: 0,
              };
              return (
                <button
                  key={room.id}
                  onClick={() => navigate(`/session/${room.id}`)}
                  className="card-premium group cursor-pointer p-5 text-left animate-fade-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-primary">
                      <DoorOpen className="h-4 w-4 shrink-0" />
                      <span className="truncate">{moduleName ? groupName : t("rooms.group")}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${toneClass[info.tone]}`}>{info.badge}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-foreground">{moduleName || room.name}</h3>
                  {info.step != null && (
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary transition-all" style={{ width: `${Math.min((info.step / 7) * 100, 100)}%` }} />
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{info.detail || `${t("rooms.step")} ${room.current_step ?? 0}`}</span>
                    {info.step != null && info.total > 0 && <span className="shrink-0">{info.done}/{info.total}</span>}
                    <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
