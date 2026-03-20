import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import {
  collection, getDocs, doc, updateDoc, setDoc, getDoc, onSnapshot, query, orderBy
} from "firebase/firestore";
import {
  Shield, Users, UserCheck, UserX, Brain, Settings, ChevronRight,
  Copy, Download, Zap, TrendingUp, DollarSign, Eye, EyeOff, RefreshCw
} from "lucide-react";
import { cn } from "../lib/utils";

// ── OWNER UID ─────────────────────────────────────────────────────────────────
// Replace this with YOUR Firebase UID. Find it in Firebase Console → Authentication → Users
const OWNER_UID = "t5POwSZuzkRnHKZEwoXtClJ3yje2";
// ─────────────────────────────────────────────────────────────────────────────

interface AppUser {
  uid: string;
  email: string;
  displayName?: string;
  phone?: string;
  createdAt?: any;
  lastLogin?: any;
  onboarded: boolean;
  businessName?: string;
  plan?: string;
  active?: boolean;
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
    provider: "gemini",
    geminiModel: "gemini-2.0-flash",
    claudeModel: "claude-sonnet-4-5",
    allowUserOverride: true,
    defaultPersonality: "Helpful assistant for a cleaning business",
    defaultTone: "professional",
  });
  const [savingAI, setSavingAI] = useState(false);
  const [showEmails, setShowEmails] = useState(false);
  const [copied, setCopied] = useState(false);

  // Guard — only owner can access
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

  useEffect(() => {
    fetchUsers();
    fetchAISettings();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const usersSnap = await getDocs(collection(db, "users"));
      const usersList: AppUser[] = [];

      for (const userDoc of usersSnap.docs) {
        const data = userDoc.data();
        // Try to get business name
        let businessName = "";
        try {
          const bizSnap = await getDoc(doc(db, "businesses", userDoc.id));
          if (bizSnap.exists()) businessName = bizSnap.data().name || "";
        } catch {}

        // Check if active (has messages in last 7 days)
        let active = false;
        try {
          const msgsSnap = await getDocs(query(collection(db, "messages"), orderBy("timestamp", "desc")));
          const recentMsgs = msgsSnap.docs.filter(m => {
            const d = m.data();
            if (d.userId !== userDoc.id) return false;
            const ts = d.timestamp?.toDate?.();
            if (!ts) return false;
            return (Date.now() - ts.getTime()) < 7 * 24 * 60 * 60 * 1000;
          });
          active = recentMsgs.length > 0;
        } catch {}

        usersList.push({
          uid: userDoc.id,
          email: data.email || "",
          displayName: data.displayName || "",
          phone: data.phone || "",
          createdAt: data.createdAt,
          lastLogin: data.lastLogin,
          onboarded: data.onboarded || false,
          businessName,
          plan: data.plan || "Free",
          active,
        });
      }

      setUsers(usersList);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const fetchAISettings = async () => {
    try {
      const snap = await getDoc(doc(db, "admin", "aiSettings"));
      if (snap.exists()) setAiSettings(snap.data() as GlobalAISettings);
    } catch {}
  };

  const saveAISettings = async () => {
    setSavingAI(true);
    try {
      await setDoc(doc(db, "admin", "aiSettings"), aiSettings);
      alert("AI settings saved for all users.");
    } catch (err) {
      alert("Error saving: " + err);
    }
    setSavingAI(false);
  };

  const exportInactiveLeads = () => {
    const inactive = users.filter(u => !u.active && u.onboarded);
    const csv = [
      "Name,Email,Phone,Business,Registered",
      ...inactive.map(u => `"${u.displayName || ""}","${u.email}","${u.phone || ""}","${u.businessName || ""}","${u.createdAt?.toDate?.()?.toLocaleDateString() || ""}"`)
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "inactive-leads.csv"; a.click();
  };

  const copyEmails = (type: "all" | "active" | "inactive") => {
    const filtered = users.filter(u => type === "all" ? true : type === "active" ? u.active : !u.active);
    navigator.clipboard.writeText(filtered.map(u => u.email).join(", "));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeUsers = users.filter(u => u.active && u.onboarded);
  const inactiveUsers = users.filter(u => !u.active && u.onboarded);
  const notOnboarded = users.filter(u => !u.onboarded);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Header */}
      <div className="border-b border-zinc-800 px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 bg-emerald-500 rounded-2xl flex items-center justify-center">
            <Shield size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight">CleanFlow Admin</h1>
            <p className="text-zinc-500 text-sm font-medium">Owner panel · {auth.currentUser?.email}</p>
          </div>
        </div>
        <button onClick={fetchUsers} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white transition-colors text-sm font-bold">
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-0 border-b border-zinc-800">
        {[
          { label: "Total users", value: users.length, color: "text-white" },
          { label: "Active (7d)", value: activeUsers.length, color: "text-emerald-400" },
          { label: "Inactive leads", value: inactiveUsers.length, color: "text-amber-400" },
          { label: "Not onboarded", value: notOnboarded.length, color: "text-red-400" },
        ].map((s, i) => (
          <div key={i} className="px-8 py-5 border-r border-zinc-800 last:border-r-0">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1">{s.label}</p>
            <p className={cn("text-3xl font-black", s.color)}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-zinc-800 px-8">
        {[
          { id: "users", label: "Users", icon: Users },
          { id: "ai", label: "AI Control", icon: Brain },
          { id: "stats", label: "Revenue", icon: TrendingUp },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={cn(
              "flex items-center gap-2 px-6 py-4 text-sm font-bold border-b-2 transition-colors",
              tab === t.id ? "border-emerald-500 text-emerald-400" : "border-transparent text-zinc-500 hover:text-zinc-300"
            )}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      <div className="p-8 max-w-7xl mx-auto">

        {/* ── USERS TAB ── */}
        {tab === "users" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex gap-3">
                <button onClick={() => copyEmails("active")} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors text-sm font-bold">
                  <Copy size={14} /> {copied ? "Copied!" : "Copy active emails"}
                </button>
                <button onClick={exportInactiveLeads} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors text-sm font-bold">
                  <Download size={14} /> Export inactive leads CSV
                </button>
                <button onClick={() => setShowEmails(!showEmails)} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white transition-colors text-sm font-bold">
                  {showEmails ? <EyeOff size={14} /> : <Eye size={14} />} {showEmails ? "Hide" : "Show"} emails
                </button>
              </div>
            </div>

            {/* Active users */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <h2 className="text-lg font-black text-white">Active users ({activeUsers.length})</h2>
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Last 7 days</span>
              </div>
              <div className="space-y-2">
                {loading ? (
                  <div className="text-zinc-500 text-sm">Loading...</div>
                ) : activeUsers.length === 0 ? (
                  <div className="text-zinc-600 text-sm py-4">No active users yet.</div>
                ) : activeUsers.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} />)}
              </div>
            </div>

            {/* Inactive users — leads */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="h-2 w-2 rounded-full bg-amber-400"></div>
                <h2 className="text-lg font-black text-white">Inactive — leads ({inactiveUsers.length})</h2>
                <span className="text-xs font-bold text-amber-500 uppercase tracking-widest">Registered but not using</span>
              </div>
              <div className="space-y-2">
                {inactiveUsers.length === 0 ? (
                  <div className="text-zinc-600 text-sm py-4">No inactive users.</div>
                ) : inactiveUsers.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} isLead />)}
              </div>
            </div>

            {/* Not onboarded */}
            {notOnboarded.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-2 w-2 rounded-full bg-red-400"></div>
                  <h2 className="text-lg font-black text-white">Signed up — never onboarded ({notOnboarded.length})</h2>
                </div>
                <div className="space-y-2">
                  {notOnboarded.map(u => <UserRow key={u.uid} user={u} showEmail={showEmails} isLead />)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── AI TAB ── */}
        {tab === "ai" && (
          <div className="max-w-2xl space-y-8">
            <div>
              <h2 className="text-xl font-black mb-2">Global AI provider</h2>
              <p className="text-zinc-500 text-sm mb-6">This controls which AI all users get by default. You can allow users to override.</p>

              <div className="grid grid-cols-2 gap-4 mb-6">
                {[
                  { id: "gemini", label: "Google Gemini", desc: "Gemini 2.0 Flash · Free tier available", color: "from-blue-500 to-cyan-500" },
                  { id: "claude", label: "Anthropic Claude", desc: "Claude Sonnet · Best quality", color: "from-purple-500 to-pink-500" },
                ].map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setAiSettings(prev => ({ ...prev, provider: p.id as any }))}
                    className={cn(
                      "p-5 rounded-2xl border-2 text-left transition-all",
                      aiSettings.provider === p.id
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-zinc-700 bg-zinc-900 hover:border-zinc-500"
                    )}
                  >
                    <div className={cn("h-10 w-10 rounded-xl bg-gradient-to-br flex items-center justify-center mb-3 text-white font-black text-lg", p.color)}>
                      {p.id === "gemini" ? "G" : "A"}
                    </div>
                    <div className="font-black text-white mb-1">{p.label}</div>
                    <div className="text-xs text-zinc-400">{p.desc}</div>
                    {aiSettings.provider === p.id && (
                      <div className="mt-2 text-xs font-black text-emerald-400 uppercase tracking-widest">Active</div>
                    )}
                  </button>
                ))}
              </div>

              <div className="space-y-4 bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
                {aiSettings.provider === "gemini" ? (
                  <div>
                    <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Gemini model</label>
                    <select
                      value={aiSettings.geminiModel}
                      onChange={(e) => setAiSettings(prev => ({ ...prev, geminiModel: e.target.value }))}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500"
                    >
                      <option value="gemini-2.0-flash">gemini-2.0-flash (recommended)</option>
                      <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                      <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Claude model</label>
                    <select
                      value={aiSettings.claudeModel}
                      onChange={(e) => setAiSettings(prev => ({ ...prev, claudeModel: e.target.value }))}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500"
                    >
                      <option value="claude-sonnet-4-5">claude-sonnet-4-5 (recommended)</option>
                      <option value="claude-haiku-4-5-20251001">claude-haiku-4-5 (fast & cheap)</option>
                      <option value="claude-opus-4-6">claude-opus-4-6 (most powerful)</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Default personality</label>
                  <input
                    value={aiSettings.defaultPersonality}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, defaultPersonality: e.target.value }))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. Helpful assistant for a cleaning business"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-zinc-400 uppercase tracking-widest block mb-2">Default tone</label>
                  <select
                    value={aiSettings.defaultTone}
                    onChange={(e) => setAiSettings(prev => ({ ...prev, defaultTone: e.target.value }))}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white font-bold text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="casual">Casual</option>
                  </select>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div>
                    <div className="font-bold text-white text-sm">Allow user override</div>
                    <div className="text-xs text-zinc-500">Users can change AI provider in their settings</div>
                  </div>
                  <button
                    onClick={() => setAiSettings(prev => ({ ...prev, allowUserOverride: !prev.allowUserOverride }))}
                    className={cn("w-12 h-6 rounded-full relative transition-colors", aiSettings.allowUserOverride ? "bg-emerald-500" : "bg-zinc-700")}
                  >
                    <div className={cn("w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all", aiSettings.allowUserOverride ? "right-0.5" : "left-0.5")} />
                  </button>
                </div>
              </div>

              <button
                onClick={saveAISettings}
                disabled={savingAI}
                className="mt-4 w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm uppercase tracking-widest transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {savingAI ? <RefreshCw size={16} className="animate-spin" /> : <Zap size={16} />}
                {savingAI ? "Saving..." : "Save AI settings for all users"}
              </button>
            </div>
          </div>
        )}

        {/* ── STATS TAB ── */}
        {tab === "stats" && (
          <div className="space-y-6">
            <h2 className="text-xl font-black">Revenue overview</h2>
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Total users", value: users.length, icon: Users, color: "bg-zinc-800" },
                { label: "Active this week", value: activeUsers.length, icon: UserCheck, color: "bg-emerald-500/10" },
                { label: "Potential leads", value: inactiveUsers.length + notOnboarded.length, icon: TrendingUp, color: "bg-amber-500/10" },
              ].map((s, i) => (
                <div key={i} className={cn("rounded-2xl p-6 border border-zinc-800", s.color)}>
                  <s.icon size={24} className="text-zinc-400 mb-3" />
                  <div className="text-3xl font-black text-white mb-1">{s.value}</div>
                  <div className="text-xs text-zinc-400 font-bold uppercase tracking-widest">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="bg-zinc-900 rounded-2xl p-6 border border-zinc-800">
              <h3 className="font-black text-white mb-4">Users by business</h3>
              <div className="space-y-3">
                {users.filter(u => u.businessName).map(u => (
                  <div key={u.uid} className="flex items-center justify-between py-2 border-b border-zinc-800 last:border-0">
                    <div>
                      <div className="font-bold text-white text-sm">{u.businessName}</div>
                      <div className="text-xs text-zinc-500">{u.email}</div>
                    </div>
                    <div className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest", u.active ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-zinc-500")}>
                      {u.active ? "Active" : "Inactive"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function UserRow({ user, showEmail, isLead }: { user: AppUser; showEmail: boolean; isLead?: boolean }) {
  return (
    <div className={cn(
      "flex items-center justify-between p-4 rounded-2xl border transition-all",
      isLead ? "bg-amber-500/5 border-amber-500/10 hover:border-amber-500/20" : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
    )}>
      <div className="flex items-center gap-4">
        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center font-black text-sm", isLead ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400")}>
          {(user.displayName || user.email)[0].toUpperCase()}
        </div>
        <div>
          <div className="font-bold text-white text-sm">{user.displayName || "No name"}</div>
          <div className="text-xs text-zinc-400">
            {showEmail ? user.email : user.email.replace(/(.{2}).*@/, "$1***@")}
            {user.phone && ` · ${user.phone}`}
            {user.businessName && ` · ${user.businessName}`}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-zinc-600 font-bold">{user.plan}</span>
        <div className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest", isLead ? "bg-amber-500/20 text-amber-400" : "bg-emerald-500/20 text-emerald-400")}>
          {isLead ? "Lead" : "Active"}
        </div>
      </div>
    </div>
  );
}
