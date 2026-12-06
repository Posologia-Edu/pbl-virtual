import { useEffect, useState, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, MessageSquare } from "lucide-react";
import EmptyState from "@/components/premium/EmptyState";

interface Props {
  roomId: string;
  sessionId?: string;
}

export default function ChatPanel({ roomId, sessionId }: Props) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [profilesMap, setProfilesMap] = useState<Record<string, string>>({});
  const profilesRef = useRef<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    profilesRef.current = profilesMap;
  }, [profilesMap]);

  const fetchProfile = useCallback(async (userId: string) => {
    if (profilesRef.current[userId]) return;
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (data) {
      setProfilesMap((prev) => ({ ...prev, [userId]: data.full_name }));
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const fetchMessages = async () => {
      const { data } = await (supabase as any)
        .from("chat_messages")
        .select("*")
        .eq("room_id", roomId)
        .eq("session_id", sessionId || null)
        .order("created_at");
      if (data) {
        setMessages(data);
        const userIds = [...new Set(data.map((m: any) => m.user_id))] as string[];
        if (userIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name")
            .in("user_id", userIds);
          if (profiles) {
            const map: Record<string, string> = {};
            profiles.forEach((p) => { map[p.user_id] = p.full_name; });
            setProfilesMap((prev) => ({ ...prev, ...map }));
          }
        }
      }
    };
    fetchMessages();

    const channel = supabase
      .channel(`chat-${roomId}-${sessionId || "all"}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "chat_messages",
        filter: `room_id=eq.${roomId}`,
      }, async (payload) => {
        const newMsg = payload.new as any;
        // Filter by session
        if (sessionId && newMsg.session_id !== sessionId) return;

        if (!profilesRef.current[newMsg.user_id]) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("user_id", newMsg.user_id)
            .maybeSingle();
          if (profile) {
            setProfilesMap((prev) => ({ ...prev, [newMsg.user_id]: profile.full_name }));
          }
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, sessionId, fetchProfile]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!text.trim() || !user) return;
    await supabase.from("chat_messages").insert({
      room_id: roomId,
      user_id: user.id,
      content: text.trim(),
      ...(sessionId ? { session_id: sessionId } : {}),
    } as any);
    setText("");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <MessageSquare className="h-4 w-4 text-primary" />
        <h3 className="font-display text-sm font-semibold text-foreground">Chat da Sessão</h3>
      </div>

      <div className="flex-1 overflow-auto p-3 space-y-3 scrollbar-thin">
        {messages.length === 0 && (
          <EmptyState compact icon={MessageSquare} title="Nenhuma mensagem ainda" description="Comece a conversa com o grupo." />
        )}
        {messages.map((msg) => {
          const isOwn = msg.user_id === user?.id;
          return (
            <div key={msg.id} className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
              <p className="text-[11px] text-muted-foreground mb-0.5">
                {profilesMap[msg.user_id] || "—"}
              </p>
              <div
                className={`max-w-[85%] px-3.5 py-2 text-sm shadow-soft ${
                  isOwn
                    ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground"
                    : "rounded-2xl rounded-bl-md border border-border bg-card text-card-foreground"
                }`}
              >
                {msg.content?.startsWith("📋 [Whiteboard compartilhado]") ? (
                  <div>
                    <p className="text-xs font-medium mb-1">📋 Whiteboard compartilhado</p>
                    <img
                      src={msg.content.split("\n")[1]}
                      alt="Whiteboard"
                      className="rounded-lg max-w-full border border-border"
                    />
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border p-3 flex gap-2">
        <Input
          placeholder="Mensagem..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          className="text-sm"
        />
        <Button size="icon" aria-label="Enviar mensagem" onClick={send} disabled={!text.trim()} className="shrink-0">
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
