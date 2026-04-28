import { useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

type AuthPanelProps = {
  onDemo: () => void;
};

export function AuthPanel({ onDemo }: AuthPanelProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMessage(error.message);
  }

  async function signUp() {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) {
      setMessage(error.message);
    } else {
      setMessage("注册成功。如果 Supabase 开启了邮件确认，请先确认邮箱。");
    }
  }

  return (
    <section className="auth-panel">
      <div>
        <p className="eyebrow">IRON JUNGLE COMMANDO</p>
        <h1>注册后开始闯关</h1>
      </div>

      {!isSupabaseConfigured && (
        <div className="notice">
          未检测到 Supabase 环境变量。现在可以进入本地演示；填好 `.env` 后注册、登录和通关数据会写入 Supabase。
        </div>
      )}

      <label>
        邮箱
        <input
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={!isSupabaseConfigured || busy}
        />
      </label>
      <label>
        密码
        <input
          type="password"
          placeholder="至少 6 位"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={!isSupabaseConfigured || busy}
        />
      </label>
      <div className="auth-actions">
        <button type="button" onClick={signIn} disabled={!isSupabaseConfigured || busy || !email || !password}>
          <LogIn size={18} />
          登录
        </button>
        <button type="button" onClick={signUp} disabled={!isSupabaseConfigured || busy || !email || !password}>
          <UserPlus size={18} />
          注册
        </button>
        {!isSupabaseConfigured && (
          <button type="button" className="secondary" onClick={onDemo}>
            本地演示
          </button>
        )}
      </div>
      {message && <p className="form-message">{message}</p>}
    </section>
  );
}
