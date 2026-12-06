import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { DoorOpen, BookOpen, ArrowRight } from "lucide-react";
import PageHeader from "@/components/premium/PageHeader";
import EmptyState from "@/components/premium/EmptyState";

export default function Rooms() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [rooms, setRooms] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("rooms")
      .select("*, groups(name)")
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setRooms(data); });
  }, [user]);

  return (
    <Layout>
      <div className="flex-1 overflow-auto p-6 lg:p-8">
        <PageHeader className="mb-6" title={t("rooms.title")} />

        {rooms.length === 0 ? (
          <EmptyState icon={BookOpen} title={t("rooms.noRooms")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <button
                key={room.id}
                onClick={() => navigate(`/session/${room.id}`)}
                className="card-premium group cursor-pointer p-5 text-left animate-fade-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-medium text-primary">
                    <DoorOpen className="h-4 w-4" />
                    {(room.groups as any)?.name || t("rooms.group")}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${room.status === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                    {room.status === "active" ? t("rooms.active") : t("rooms.ended")}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-foreground">{room.name}</h3>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{t("rooms.step")} {room.current_step}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
