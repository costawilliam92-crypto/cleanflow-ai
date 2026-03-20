import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from "firebase/firestore";
import { Users, Plus, Trash2, Eye, EyeOff, X, CheckCircle2, Calendar, DollarSign, BarChart2, Clock, Settings } from "lucide-react";
import { cn } from "../lib/utils";

export type TeamRole = "admin" | "manager" | "cleaner";

export interface TeamMember {
  id?: string;
  userId: string;
  name: string;
  email: string;
  phone?: string;
  role: TeamRole;
  permissions: {
    viewSchedule: boolean;
    viewPayments: boolean;
    viewClients: boolean;
    editJobs: boolean;
    viewReports: boolean;
  };
  active: boolean;
  pinCode?: string;
  createdAt?: any;
}

const ROLE_COLORS: Record<TeamRole, string> = {
  admin: "bg-purple-500/20 text-purple-400",
  manager: "bg-blue-500/20 text-blue-400",
  cleaner: "bg-emerald-500/20 text-emerald-400",
};

const ROLE_DEFAULTS: Record<TeamRole, TeamMember["permissions"]> = {
  admin:   { viewSchedule: true,  viewPayments: true,  viewClients: true,  editJobs: true,  viewReports: true  },
  manager: { viewSchedule: true,  viewPayments: true,  viewClients: true,  editJobs: true,  viewReports: false },
  cleaner: { viewSchedule: true,  viewPayments: false, viewClients: false, editJobs: false, viewReports: false },
};

export default function Team() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<Partial<TeamMember>>({ name: "", email: "", phone: "", role: "cleaner", permissions: ROLE_DEFAULTS.cleaner, active: true });
  const [saving, setSaving] = useState(false);
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(collection(db, "team"), where("userId", "==", auth.currentUser.uid));
    return onSnapshot(q, snap => setMembers(snap.docs.map(d => ({ id: d.id, ...d.data() } as TeamMember))));
  }, []);

  const handleRoleChange = (role: TeamRole) => setForm(p => ({ ...p, role, permissions: ROLE_DEFAULTS[role] }));

  const togglePerm = (field: keyof TeamMember["permissions"]) =>
    setForm(p => ({ ...p, permissions: { ...(p.permissions as any), [field]: !(p.permissions as any)?.[field] } }));

  const handleSave = async () => {
    if (!auth.currentUser || !form.name?.trim() || !form.email?.trim()) return;
    setSaving(true);
    try {
      const data = {
        userId: auth.currentUser.uid,
        name: form.name, email: form.email, phone: form.phone || "",
        role: form.role || "cleaner",
        permissions: form.permissions || ROLE_DEFAULTS.cleaner,
        active: form.active ?? true,
        pinCode: form.pinCode || Math.floor(1000 + Math.random() * 9000).toString(),
        ...(editingMember ? {} : { createdAt: serverTimestamp() }),
      };
      if (editingMember?.id) await updateDoc(doc(db, "team", editingMember.id), data);
      else await addDoc(collection(db, "team"), data);
      setShowAddModal(false); setEditingMember(null);
      setForm({ name: "", email: "", phone: "", role: "cleaner", permissions: ROLE_DEFAULTS.cleaner, active: true });
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this team member?")) return;
    await deleteDoc(doc(db, "team", id));
  };

  const openEdit = (member: TeamMember) => { setEditingMember(member); setForm(member); setShowAddModal(true); };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-zinc-900">Team</h1>
          <p className="text-zinc-500 font-medium">Manage your staff and their access.</p>
        </div>
        <button onClick={() => { setEditingMember(null); setForm({ name: "", email: "", phone: "", role: "cleaner", permissions: ROLE_DEFAULTS.cleaner, active: true }); setShowAddModal(true); }} className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-zinc-900 text-white font-black text-sm hover:bg-emerald-500 transition-colors">
          <Plus size={18} /> Add team member
        </button>
      </div>

      {/* Permission summary */}
      <div className="glass-card p-6 rounded-[32px] border border-zinc-100">
        <h3 className="font-black text-zinc-900 mb-4 text-lg">Access by role</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-zinc-100">
              <th className="text-left py-3 pr-6 font-black text-zinc-400 uppercase tracking-widest text-[10px]">Role</th>
              {["Schedule","Payments","Clients","Edit jobs","Reports","Inbox"].map(h => (
                <th key={h} className="text-center py-3 px-3 font-black text-zinc-400 uppercase tracking-widest text-[10px]">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {(["admin","manager","cleaner"] as TeamRole[]).map(role => (
                <tr key={role} className="border-b border-zinc-50">
                  <td className="py-3 pr-6"><span className={cn("px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest", ROLE_COLORS[role])}>{role}</span></td>
                  {[ROLE_DEFAULTS[role].viewSchedule, ROLE_DEFAULTS[role].viewPayments, ROLE_DEFAULTS[role].viewClients, ROLE_DEFAULTS[role].editJobs, ROLE_DEFAULTS[role].viewReports].map((ok, i) => (
                    <td key={i} className="text-center py-3 px-3">{ok ? <CheckCircle2 size={16} className="text-emerald-500 mx-auto" /> : <X size={16} className="text-zinc-300 mx-auto" />}</td>
                  ))}
                  <td className="text-center py-3 px-3"><X size={16} className="text-zinc-300 mx-auto" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-400 font-medium mt-4">* Inbox/client messages — owner only, never shared.</p>
      </div>

      {/* Team list */}
      {members.length === 0 ? (
        <div className="text-center py-16 text-zinc-400"><Users size={40} className="mx-auto mb-3 opacity-30" /><p className="font-bold">No team members yet.</p><p className="text-sm">Add your first staff member above.</p></div>
      ) : (
        <div className="space-y-4">
          {members.map(member => (
            <div key={member.id} className="glass-card p-6 rounded-[32px] border border-zinc-100 hover:border-emerald-200 transition-all group">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-5">
                  <div className={cn("h-14 w-14 rounded-2xl flex items-center justify-center font-black text-xl", ROLE_COLORS[member.role])}>{member.name[0]}</div>
                  <div>
                    <div className="flex items-center gap-3"><h4 className="text-lg font-black text-zinc-900">{member.name}</h4><span className={cn("px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest", ROLE_COLORS[member.role])}>{member.role}</span>{!member.active && <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-zinc-100 text-zinc-500">Inactive</span>}</div>
                    <p className="text-sm text-zinc-400 font-medium">{member.email}{member.phone ? ` · ${member.phone}` : ""}</p>
                    <div className="flex gap-2 mt-2">
                      {member.permissions.viewSchedule && <span className="text-[10px] font-bold bg-zinc-100 text-zinc-500 px-2 py-0.5 rounded-lg">Schedule</span>}
                      {member.permissions.viewPayments && <span className="text-[10px] font-bold bg-zinc-100 text-zinc-500 px-2 py-0.5 rounded-lg">Payments</span>}
                      {member.permissions.viewClients && <span className="text-[10px] font-bold bg-zinc-100 text-zinc-500 px-2 py-0.5 rounded-lg">Clients</span>}
                      {member.permissions.editJobs && <span className="text-[10px] font-bold bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-lg">Edit jobs</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(member)} className="h-10 w-10 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 hover:text-zinc-700 transition-colors"><Settings size={16} /></button>
                  <button onClick={() => handleDelete(member.id!)} className="h-10 w-10 rounded-xl bg-red-50 flex items-center justify-center text-red-400 hover:text-red-600 transition-colors"><Trash2 size={16} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-[40px] p-8 shadow-2xl animate-in fade-in zoom-in duration-300 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-black text-zinc-900">{editingMember ? "Edit member" : "Add team member"}</h2>
              <button onClick={() => setShowAddModal(false)} className="h-10 w-10 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200"><X size={20} /></button>
            </div>
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Name *</label>
                <input value={form.name || ""} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-5 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="e.g. John Smith" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Email *</label>
                <input type="email" value={form.email || ""} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-5 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="john@example.com" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Phone</label>
                <input value={form.phone || ""} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-5 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="+61 400 000 000" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Role</label>
                <div className="grid grid-cols-3 gap-3">
                  {(["cleaner","manager","admin"] as TeamRole[]).map(role => (
                    <button key={role} onClick={() => handleRoleChange(role)} className={cn("py-3 rounded-2xl text-sm font-black uppercase tracking-widest transition-all border-2", form.role === role ? ROLE_COLORS[role] + " border-current" : "text-zinc-400 border-zinc-100 hover:border-zinc-200")}>{role}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Permissions</label>
                <div className="bg-zinc-50 rounded-2xl px-5 py-2">
                  {[
                    { label: "View schedule", icon: Calendar, field: "viewSchedule" as const },
                    { label: "View payments", icon: DollarSign, field: "viewPayments" as const },
                    { label: "View clients list", icon: Users, field: "viewClients" as const },
                    { label: "Edit jobs", icon: CheckCircle2, field: "editJobs" as const },
                    { label: "View reports", icon: BarChart2, field: "viewReports" as const },
                  ].map(({ label, icon: Icon, field }) => (
                    <div key={field} className="flex items-center justify-between py-3 border-b border-zinc-100 last:border-0">
                      <div className="flex items-center gap-3"><Icon size={16} className="text-zinc-400" /><span className="text-sm font-bold text-zinc-700">{label}</span></div>
                      <button onClick={() => togglePerm(field)} className={cn("w-10 h-5 rounded-full relative transition-colors", (form.permissions as any)?.[field] ? "bg-emerald-500" : "bg-zinc-300")}>
                        <div className={cn("w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all shadow-sm", (form.permissions as any)?.[field] ? "right-0.5" : "left-0.5")} />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3"><X size={16} className="text-red-400" /><span className="text-sm font-bold text-zinc-700">Inbox / client messages</span></div>
                    <span className="text-xs font-black text-red-400 uppercase">Owner only</span>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400">PIN code</label>
                <div className="relative">
                  <input type={showPin ? "text" : "password"} value={form.pinCode || ""} onChange={e => setForm(p => ({ ...p, pinCode: e.target.value }))} className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-5 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="4-digit PIN" maxLength={4} />
                  <button type="button" onClick={() => setShowPin(!showPin)} className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700">{showPin ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div><div className="font-bold text-zinc-900 text-sm">Active</div><div className="text-xs text-zinc-400">Can log in and use the app</div></div>
                <button onClick={() => setForm(p => ({ ...p, active: !p.active }))} className={cn("w-12 h-6 rounded-full relative transition-colors", form.active ? "bg-emerald-500" : "bg-zinc-300")}>
                  <div className={cn("w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all shadow-sm", form.active ? "right-0.5" : "left-0.5")} />
                </button>
              </div>
            </div>
            <button onClick={handleSave} disabled={saving || !form.name?.trim() || !form.email?.trim()} className="mt-6 w-full py-5 rounded-[24px] bg-zinc-900 text-white font-black text-sm uppercase tracking-widest hover:bg-emerald-500 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {saving ? <Clock size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
              {saving ? "Saving..." : editingMember ? "Save changes" : "Add member"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
