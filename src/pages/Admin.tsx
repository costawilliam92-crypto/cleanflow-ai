import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, getDocs, doc, setDoc, getDoc, query, orderBy } from "firebase/firestore";
import { Shield, Users, UserCheck, Brain, TrendingUp, RefreshCw, Copy, Download, Eye, EyeOff, Zap, X } from "lucide-react";
import { cn } from "../lib/utils";

const OWNER_UID = "t5P0wSZuzkRnHKZEwoXtCIJ3yje2";

interface AppUser {
  uid: string;
  email: string;
  displayName?: string;
  phone?: string;
  onboarded: boolean;
  businessName?: string;
  active?: boolean;
  createdAt?: any;
}

interface GlobalAISettings {
  provider: "gemini" | "claude";
  geminiModel: string;
  claudeModel: string;
  allowUserOverride: boolean;
  defaultPersonality: string;
  defaultTone: string;
}

export default function Admin() {
  const [tab, setTab] = useState<"users" | "ai" | "stats">("users");
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiSettings, setAiSettings] = useState<GlobalAISettings>({
    provider: "gemini", geminiModel: "gemini-2.0-flash", claudeModel: "claude-sonnet-4-5",
    allowUserOverride: true, defaultPersonality: "Helpful assistant for a cleaning business", defaultTone: "professional",
  });
  const [savingAI, setSavingAI] = useState(false);
  const [showEmails, setShowEmails] = useState(false);
  const [copied, setCopied] = useState("");

  if (auth.currentUser?.uid !== OWNER_UID) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-950">
        <div className="text-center space-y-4">
          <Shield size={48} className="text-red-500 mx-auto" />
          <h1 className="text-2xl font-black text-white">Access Denied</h1>
          <p className="text-zinc-500">You don't have permission to view this page.</p>
        </div>
      </div>
    );
  }

  useEffect(() => { fetchUsers(); fetchAISettings(); }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const usersSnap = await getDocs(collection(db, "users"));
      const list: AppUser[] = [];
      for (const d of usersSnap.docs) {
        const data = d.data();
        let businessName = "";
        try { const b = await getDoc(doc(db, "businesses", d.id)); if (b.exists()) businessName = b.data().name || ""; } catch {}
        let active = false;
        try {
          const msgs = await getDocs(query(collection(db, "messages"), orderBy("timestamp", "desc")));
          active = msgs.docs.some(m => {
            const md = m.data(); if (md.userId !== d.id) return false;
            const ts = md.timestamp?.toDate?.(); if (!ts) return false;
            return (Date.now() - ts.getTime()) < 7 * 24 * 60 * 60 * 1000;
          });
        } catch {}
        list.push({ uid: d.id, email: data.email || "", displayName: data.displayName || "", phone: data.phone || "", onboarded: data.onboarded || false, businessName, active, createdAt: data.createdAt });
      }
      setUsers(list);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const fetchAISettings = async () => {
    try { const s = await getDoc(doc(db, "admin", "aiSettings")); if (s.exists()) setAiSettings(s.data() as GlobalAISettings); } catch {}
  };

  const saveAISettings = async () => {
    setSavingAI(true);
    try { await setDoc(doc(db, "admin", "aiSettings"), aiSettings); alert("Saved for all users!"); }
    catch (err) { alert("Error: " + err); }
    setSavingAI(false);
  };

  const copyEmails = (type: "all" | "active" | "inactive") => {
    const list = users.filter(u => type === "all" ? true : type === "active" ? u.active : !u.active);
    navigator.clipboard.writeText(list.map(u => u.email).join(", "));
    setCopied(type); setTimeout(() => setCopied(""), 2000);
  };

  const exportCSV = () => {
    const inactive = users.filter(u => !u.active && u.onboarded);
    const csv = ["Name,Email,Phone,Business", ...inactive.map(u => `"${u.displayName}","${u.email}","${u.phone}","${u.businessName}"`)].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "leads.csv"; a.click();
  };

  const activeUsers = users.filter(u => u.active && u.onboarded);
  const inactiveUsers = users.filter(u => !u.active && u.onboarded);
  const notOnboarded = users.filter(u => !u.onboarded);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="border-b border-zinc-800 px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 bg-emerald-500 rounded-2xl flex items-center justify-center"><Shield size={20} /></div>
          <div><h1 className="text-2xl font-black">CleanFlow Admin</h1><p className="text-zinc-500 text-sm">Super admin · {auth.currentUser?.email}</p></div>
        </div>
        <button onClick={fetchUsers} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-sm font-bold"><RefreshCw size={16} /> Refresh</button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 border-b border-zinc-800">
        {[{ label: "Total users", value: users.length, color: "text-white" }, { label: "Active (7d)", value: activeUsers.length, color: "text-emerald-400" }, { label: "Inactive leads", value: inactiveUsers.length, color: "text-amber-400" }, { label: "Not onboarded", value: notOnboarded.length, color: "text-red-400" }].map((s, i) => (
          <div key={i} className="px-8 py-5 border-r border-zinc-800 last:border-r-0">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">{s.label}</p>
            <p className={cn("text-3xl font-black", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-zinc-800 px-8">
        {[{ id: "users", label: "Users", icon: Users }, { id: "ai", label: "AI Control", icon: Brain }, { id: "stats", label: "Overview", icon: TrendingUp }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id as any)} className={cn("flex items-center gap-2 px-6 py-4 text-sm font-bold border-b-2 transition-colors", tab === t.id ? "border-emerald-500 text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-300")}>
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      <div className="p-8 max-w-7xl mx-auto">

        {/* USERS */}
        {tab === "users" && (
          <div className="space-y-6">
            <div className="flex gap-3 flex-wrap">
              <button onClick={() => copyEmails("active")} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-sm font-bold"><Copy size={14} />{copied === "active" ? "Copied!" : "Copy active emails"}</button>
              <button onClick={() => copyEmails("inactive")} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 text-sm font-bold"><Copy size={14} />{copied === "inactive" ? "Copied!" : "Copy inactive emails"}</button>
              <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 text-sm font-bold"><Download size={14} /> Export leads CSV</button>
              <button onClick={() => setShowEmails(!showEmails)} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white text-sm font-bold">{showEmails ? <EyeOff size={14} /> : <Eye size={14} />} {showEmails ? "Hide" : "Show"} full emails</button>
            </div>

            <Section title="Active users" count={activeUsers.length} dot="bg-emerald-400 animate-pulse" sub="Active in last 7 days">
              {loading ? <div className="text-zinc-500 text-sm py-4">Loading...</div> : activeUsers.length === 0 ? <div className="text-zinc-600 text-sm py-4">No active users yet.</div> : activeUsers.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} />)}
            </Section>

            <Section title="Inactive — leads" count={inactiveUsers.length} dot="bg-amber-400" sub="Registered but not using — potential re-engagement">
              {inactiveUsers.length === 0 ? <div className="text-zinc-600 text-sm py-4">None yet.</div> : inactiveUsers.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} isLead />)}
            </Section>

            {notOnboarded.length > 0 && (
              <Section title="Signed up — never onboarded" count={notOnboarded.length} dot="bg-red-400" sub="Created account but never set up business">
                {notOnboarded.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} isLead />)}
              </Section>
            )}
          </div>
        )}

        {/* AI */}
        {tab === "ai" && (
          <div className="max-w-2xl space-y-6">
            <div><h2 className="text-xl font-black mb-1">Global AI provider</h2><p className="text-zinc-500 text-sm">Controls which AI all users get by default.</p></div>
            <div className="grid grid-cols-2 gap-4">
              {[{ id: "gemini", label: "Google Gemini", desc: "Gemini 2.0 Flash · Free tier available" }, { id: "claude", label: "Anthropic Claude", desc: "Claude Sonnet · Best quality" }].map(p => (
                <button key={p.id} onClick={() => setAiSettings(prev => ({ ...prev, provider: p.id as any }))} className={cn("p-5 rounded-2xl border-2 text-left transition-all", aiSettings.provider === p.id ? "border-emerald-500 bg-emerald-500/10" : "border-zinc-700 bg-zinc-900 hover:border-zinc-500")}>
                  <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center mb-3 text-white font-black text-lg", p.id === "gemini" ? "bg-blue-500" : "bg-purple-500")}>{p.id === "gemini" ? "G" : "A"}</div>
                  <div className="font-black text-white mb-1">{p.label}</div>
                  <div className="text-xs text-zinc-400">{p.desc}</div>
                  {aiSettings.provider === p.id && <div className="mt-2 text-xs font-black text-emerald-400 uppercase tracking-widest">Active</div>}
                </button>
              ))}
            </div>
            <div className="space-y-4 bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
              <div>
                <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Model</label>
                {aiSettings.provider === "gemini" ? (
                  <select value={aiSettings.geminiModel} onChange={e => setAiSettings(p => ({ ...p, geminiModel: e.target.value }))} className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500">
                    <option value="gemini-2.0-flash">gemini-2.0-flash (recommended)</option>
                    <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                    <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                  </select>
                ) : (
                  <select value={aiSettings.claudeModel} onChange={e => setAiSettings(p => ({ ...p, claudeModel: e.target.value }))} className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500">
                    <option value="claude-sonnet-4-5">claude-sonnet-4-5 (recommended)</option>
                    <option value="claude-haiku-4-5-20251001">claude-haiku-4-5 (fast & cheap)</option>
                    <option value="claude-opus-4-6">claude-opus-4-6 (most powerful)</option>
                  </select>
                )}
              </div>
              <div>
                <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Default personality</label>
                <input value={aiSettings.defaultPersonality} onChange={e => setAiSettings(p => ({ ...p, defaultPersonality: e.target.value }))} className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Default tone</label>
                <select value={aiSettings.defaultTone} onChange={e => setAiSettings(p => ({ ...p, defaultTone: e.target.value }))} className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500">
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="casual">Casual</option>
                </select>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div><div className="font-bold text-white text-sm">Allow user override</div><div className="text-xs text-zinc-500">Users can change their own AI in Settings</div></div>
                <button onClick={() => setAiSettings(p => ({ ...p, allowUserOverride: !p.allowUserOverride }))} className={cn("w-12 h-6 rounded-full relative transition-colors", aiSettings.allowUserOverride ? "bg-emerald-500" : "bg-zinc-700")}>
                  <div className={cn("w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all shadow-sm", aiSettings.allowUserOverride ? "right-0.5" : "left-0.5")} />
                </button>
              </div>
            </div>
            <button onClick={saveAISettings} disabled={savingAI} className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm uppercase tracking-widest transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {savingAI ? <RefreshCw size={16} className="animate-spin" /> : <Zap size={16} />}
              {savingAI ? "Saving..." : "Save AI settings for all users"}
            </button>
          </div>
        )}

        {/* STATS */}
        {tab === "stats" && (
          <div className="space-y-6">
            <h2 className="text-xl font-black">Overview</h2>
            <div className="grid grid-cols-3 gap-4">
              {[{ label: "Total registered", value: users.length, color: "text-white" }, { label: "Active this week", value: activeUsers.length, color: "text-emerald-400" }, { label: "Re-engagement leads", value: inactiveUsers.length + notOnboarded.length, color: "text-amber-400" }].map((s, i) => (
                <div key={i} className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
                  <div className={cn("text-3xl font-black mb-1", s.color)}>{s.value}</div>
                  <div className="text-xs text-zinc-400 font-bold uppercase tracking-widest">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
              <h3 className="font-black text-white mb-4">All businesses</h3>
              <div className="space-y-3">
                {users.filter(u => u.businessName).map(u => (
                  <div key={u.uid} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-0">
                    <div><div className="font-bold text-white text-sm">{u.businessName}</div><div className="text-xs text-zinc-500">{showEmails ? u.email : u.email.replace(/(.{2}).*@/, "$1***@")}</div></div>
                    <span className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest", u.active ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-zinc-500")}>{u.active ? "Active" : "Inactive"}</span>
                  </div>
                ))}
                {users.filter(u => u.businessName).length === 0 && <p className="text-zinc-600 text-sm">No businesses yet.</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, count, dot, sub, children }: any) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div className={cn("h-2 w-2 rounded-full flex-shrink-0", dot)} />
        <h2 className="text-lg font-black text-white">{title} ({count})</h2>
        <span className="text-xs font-bold text-zinc-500">{sub}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function UserRow({ user, showEmail, isLead }: { user: AppUser; showEmail: boolean; isLead?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between p-4 rounded-2xl border transition-all", isLead ? "bg-amber-500/5 border-amber-500/10" : "bg-zinc-900 border-zinc-800 hover:border-zinc-700")}>
      <div className="flex items-center gap-4">
        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center font-black text-sm", isLead ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400")}>
          {(user.displayName || user.email)[0]?.toUpperCase()}
        </div>
        <div>
          <div className="font-bold text-white text-sm">{user.displayName || "No name"}{user.businessName ? ` · ${user.businessName}` : ""}</div>
          <div className="text-xs text-zinc-400">{showEmail ? user.email : user.email.replace(/(.{2}).*@/, "$1***@")}{user.phone ? ` · ${user.phone}` : ""}</div>
        </div>
      </div>
      <span className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest", isLead ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400")}>
        {isLead ? "Lead" : "Active"}
      </span>
    </div>
  );
}
