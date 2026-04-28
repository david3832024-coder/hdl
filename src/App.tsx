import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { LogOut, Trophy } from "lucide-react";
import { AuthPanel } from "./components/AuthPanel";
import { PhaserGame } from "./game/PhaserGame";
import type { ProgressPayload } from "./game/CommandoScene";
import {
  getLocalDemoSession,
  isSupabaseConfigured,
  loadLocalProgress,
  saveLocalProgress,
  supabase,
  type ProgressRow
} from "./lib/supabase";

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const isDemo = session?.access_token === "demo";
  const playerEmail = session?.user.email ?? "demo@local";
  const playerName = useMemo(() => playerEmail.split("@")[0].toUpperCase(), [playerEmail]);

  useEffect(() => {
    if (!supabase) return undefined;
    const client = supabase;

    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setProgress([]);
      return;
    }

    if (isDemo || !supabase) {
      setProgress(loadLocalProgress());
      return;
    }
    const client = supabase;

    client
      .from("run_progress")
      .select("*")
      .order("stage", { ascending: true })
      .then(async ({ data, error }) => {
        if (error) {
          setSaveMessage(error.message);
          return;
        }

        if (data && data.length > 0) {
          setProgress(data);
          return;
        }

        const initialRow: ProgressRow = {
          user_id: session.user.id,
          email: session.user.email ?? "player@unknown",
          stage: 1,
          best_score: 0,
          cleared: false,
          lives: 3,
          last_checkpoint: 0
        };

        const { data: created, error: createError } = await client
          .from("run_progress")
          .upsert(initialRow, { onConflict: "user_id,stage" })
          .select("*")
          .single();

        if (createError) {
          setSaveMessage(createError.message);
          return;
        }

        setProgress(created ? [created] : []);
      });
  }, [session, isDemo]);

  const handleProgress = useCallback(
    async (payload: ProgressPayload) => {
      if (!session) return;
      const previous = progress.find((row) => row.stage === payload.stage);
      const row: ProgressRow = {
        user_id: session.user.id,
        email: playerEmail,
        stage: payload.stage,
        best_score: Math.max(previous?.best_score ?? 0, payload.score),
        cleared: Boolean(previous?.cleared || payload.cleared),
        lives: payload.lives,
        last_checkpoint: Math.max(previous?.last_checkpoint ?? 0, payload.checkpoint)
      };

      if (isDemo || !supabase) {
        setProgress(saveLocalProgress(row));
        setSaveMessage("本地演示进度已保存");
        return;
      }

      setSaving(true);
      const { data, error } = await supabase
        .from("run_progress")
        .upsert(row, { onConflict: "user_id,stage" })
        .select("*")
        .single();
      setSaving(false);

      if (error) {
        setSaveMessage(error.message);
        return;
      }

      setProgress((current) => {
        const next = current.filter((item) => item.stage !== data.stage);
        return [...next, data].sort((a, b) => a.stage - b.stage);
      });
      setSaveMessage(payload.cleared ? "通关数据已保存到 Supabase" : "检查点已保存到 Supabase");
    },
    [isDemo, playerEmail, progress, session]
  );

  async function signOut() {
    if (isDemo || !supabase) {
      setSession(null);
      return;
    }
    await supabase.auth.signOut();
  }

  if (!session) {
    return (
      <main className="app auth-layout">
        <AuthPanel onDemo={() => setSession(getLocalDemoSession())} />
        <aside className="setup-panel">
          <h2>Supabase 设置</h2>
          <p>在 Supabase SQL Editor 执行 `supabase-schema.sql`，再把项目 URL 和 anon key 放进 `.env`。</p>
        </aside>
      </main>
    );
  }

  const current = progress.find((row) => row.stage === 1);

  return (
    <main className="app game-layout">
      <section className="game-stage">
        <PhaserGame playerName={playerName} onProgress={handleProgress} />
      </section>
      <aside className="mission-panel">
        <div className="player-row">
          <div>
            <p className="eyebrow">SIGNED IN</p>
            <h1>{playerName}</h1>
          </div>
          <button type="button" className="icon-button" title="退出登录" onClick={signOut}>
            <LogOut size={19} />
          </button>
        </div>

        <div className="stat-grid">
          <div>
            <span>最高分</span>
            <strong>{current?.best_score ?? 0}</strong>
          </div>
          <div>
            <span>检查点</span>
            <strong>{current?.last_checkpoint ?? 0}m</strong>
          </div>
          <div>
            <span>状态</span>
            <strong>{current?.cleared ? "已通关" : "进行中"}</strong>
          </div>
          <div>
            <span>存档</span>
            <strong>{isDemo ? "本地" : "Supabase"}</strong>
          </div>
        </div>

        <div className="badge-line">
          <Trophy size={18} />
          <span>{saving ? "正在保存..." : saveMessage || "检查点和通关后会自动保存"}</span>
        </div>

        {!isSupabaseConfigured && <p className="hint">配置 `.env` 后重启开发服务器即可启用真实注册和云存档。</p>}
      </aside>
    </main>
  );
}
