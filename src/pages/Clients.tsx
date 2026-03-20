import React, { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, query, where, onSnapshot, addDoc, getDocs } from "firebase/firestore";
import { Plus, Search, User, Phone, MapPin, DollarSign, Briefcase, MessageSquare, ArrowLeft, MoreHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Client } from "../types";
import { cn } from "../lib/utils";

export default function Clients() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", phone: "", address: "" });
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientHistory, setClientHistory] = useState<{ quotes: any[], messages: any[] }>({ quotes: [], messages: [] });

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, "clients"), where("userId", "==", auth.currentUser.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      setClients(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client)));
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!selectedClient || !auth.currentUser) return;

    const fetchHistory = async () => {
      const uid = auth.currentUser?.uid;
      const quotesQ = query(
        collection(db, "quotes"),
        where("clientId", "==", selectedClient.id),
        where("userId", "==", uid)
      );
      const messagesQ = query(
        collection(db, "messages"),
        where("clientId", "==", selectedClient.id),
        where("userId", "==", uid)
      );

      const [quotesSnap, messagesSnap] = await Promise.all([
        getDocs(quotesQ),
        getDocs(messagesQ)
      ]);

      setClientHistory({
        quotes: quotesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })),
        messages: messagesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
      });
    };

    fetchHistory();
  }, [selectedClient]);

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    try {
      await addDoc(collection(db, "clients"), {
        userId: auth.currentUser.uid,
        ...newClient,
        totalJobs: 0,
        totalRevenue: 0
      });
      setShowAddModal(false);
      setNewClient({ name: "", phone: "", address: "" });
    } catch (err) {
      console.error(err);
    }
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.phone.includes(searchTerm)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight text-zinc-900">Clients</h1>
          <p className="text-zinc-500 font-medium text-lg">Manage your customer database and history.</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary flex items-center gap-2 px-6"
        >
          <Plus size={20} /> Add Client
        </button>
      </div>

      <div className="relative group">
        <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-emerald-500 transition-colors" size={20} />
        <input
          type="text"
          placeholder="Search by name or phone..."
          className="w-full rounded-[24px] border border-zinc-200 bg-white pl-14 pr-6 py-4 text-lg focus:border-emerald-500 focus:outline-none transition-all shadow-sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="glass-card rounded-[32px] overflow-hidden border border-zinc-100 shadow-xl shadow-zinc-100/50">
        {/* Desktop View */}
        <div className="hidden md:block">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/50 border-b border-zinc-100">
                <th className="px-8 py-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-400">Client</th>
                <th className="px-8 py-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-400">Contact</th>
                <th className="px-8 py-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-400">Jobs</th>
                <th className="px-8 py-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-400">Revenue</th>
                <th className="px-8 py-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-400 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredClients.map((client) => (
                <tr key={client.id} className="hover:bg-emerald-50/30 transition-all cursor-pointer group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 font-black group-hover:bg-emerald-500 group-hover:text-white transition-all">
                        {client.name[0]}
                      </div>
                      <span className="font-black text-zinc-900 text-lg tracking-tight group-hover:text-emerald-600 transition-colors">{client.name}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-col">
                      <span className="text-zinc-900 font-bold">{client.phone}</span>
                      <span className="text-xs text-zinc-400 font-medium truncate max-w-[200px]">{client.address || "No address"}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-1.5 text-xs font-black text-zinc-500 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-all">
                      <Briefcase size={14} /> {client.totalJobs}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <span className="font-black text-emerald-600 text-lg tracking-tighter">${client.totalRevenue}</span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <button 
                      onClick={() => setSelectedClient(client)}
                      className="h-10 w-10 rounded-xl bg-zinc-50 text-zinc-400 flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all mx-auto md:ml-auto"
                    >
                      <MoreHorizontal size={20} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="md:hidden divide-y divide-zinc-100">
          {filteredClients.map((client) => (
            <div key={client.id} className="p-6 space-y-6 hover:bg-emerald-50/30 transition-all">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 font-black text-xl">
                    {client.name[0]}
                  </div>
                  <div>
                    <p className="font-black text-zinc-900 text-lg tracking-tight">{client.name}</p>
                    <p className="text-sm text-zinc-500 font-medium">{client.phone}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedClient(client)}
                  className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center justify-center rounded-2xl bg-zinc-50 p-3 border border-zinc-100">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">Jobs</span>
                  <span className="text-xl font-black text-zinc-900 mt-1">{client.totalJobs}</span>
                </div>
                <div className="flex flex-col items-center justify-center rounded-2xl bg-emerald-50 p-3 border border-emerald-100">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600">Revenue</span>
                  <span className="text-xl font-black text-emerald-600 mt-1">${client.totalRevenue}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <a 
                  href={`tel:${client.phone}`}
                  className="flex-1 btn-secondary py-3 text-sm"
                >
                  <Phone size={18} /> Call
                </a>
                <button 
                  onClick={() => navigate("/inbox")}
                  className="flex-1 btn-primary py-3 text-sm"
                >
                  <MessageSquare size={18} /> Message
                </button>
              </div>
            </div>
          ))}
        </div>

        {filteredClients.length === 0 && (
          <div className="px-8 py-20 text-center space-y-4">
            <div className="h-20 w-20 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-200">
              <User size={40} />
            </div>
            <div className="max-w-xs mx-auto">
              <p className="text-zinc-900 font-black text-xl tracking-tight">No clients found</p>
              <p className="text-zinc-500 font-medium mt-1">Try searching for something else or add a new client.</p>
            </div>
          </div>
        )}
      </div>

      {/* Add Client Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 p-4 backdrop-blur-md animate-in fade-in duration-300">
          <div className="w-full max-w-md glass-card p-10 rounded-[40px] shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="text-center mb-8">
              <div className="h-16 w-16 bg-emerald-500 text-white rounded-[24px] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-200">
                <Plus size={32} />
              </div>
              <h2 className="text-2xl font-black tracking-tight text-zinc-900">Add New Client</h2>
              <p className="text-zinc-500 font-medium mt-1">Grow your business database.</p>
            </div>

            <form onSubmit={handleAddClient} className="space-y-6">
              <div>
                <label className="block text-xs font-black uppercase tracking-[0.2em] text-zinc-400 mb-2 px-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  className="w-full rounded-[20px] border border-zinc-200 px-5 py-4 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                  value={newClient.name}
                  onChange={(e) => setNewClient({ ...newClient, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-[0.2em] text-zinc-400 mb-2 px-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  placeholder="+61 400 000 000"
                  className="w-full rounded-[20px] border border-zinc-200 px-5 py-4 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                  value={newClient.phone}
                  onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-black uppercase tracking-[0.2em] text-zinc-400 mb-2 px-1">Address</label>
                <input
                  type="text"
                  placeholder="123 Business St, Sydney"
                  className="w-full rounded-[20px] border border-zinc-200 px-5 py-4 focus:border-emerald-500 focus:outline-none transition-all font-medium"
                  value={newClient.address}
                  onChange={(e) => setNewClient({ ...newClient, address: e.target.value })}
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary flex-1 py-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 py-4"
                >
                  Create Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Profile Modal */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-zinc-900/60 p-0 md:p-4 backdrop-blur-md animate-in fade-in duration-300">
          <div className="w-full max-w-2xl h-[95vh] md:h-auto md:max-h-[90vh] glass-card rounded-t-[40px] md:rounded-[40px] overflow-hidden flex flex-col shadow-2xl animate-in slide-in-from-bottom-10 duration-500">
            <div className="p-8 border-b border-zinc-100 flex items-center justify-between bg-white/80 backdrop-blur-sm sticky top-0 z-10">
              <div className="flex items-center gap-5">
                <div className="h-16 w-16 rounded-[24px] bg-emerald-500 text-white flex items-center justify-center shadow-xl shadow-emerald-200">
                  <User size={32} />
                </div>
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-zinc-900">{selectedClient.name}</h2>
                  <p className="text-emerald-600 font-bold tracking-tight">{selectedClient.phone}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedClient(null)}
                className="h-12 w-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center hover:bg-zinc-200 transition-all"
              >
                <Plus className="rotate-45" size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-10 no-scrollbar">
              {/* Stats */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-6 rounded-[28px] bg-zinc-50 border border-zinc-100 text-center">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-2">Total Jobs</p>
                  <p className="text-3xl font-black text-zinc-900 tracking-tighter">{selectedClient.totalJobs}</p>
                </div>
                <div className="p-6 rounded-[28px] bg-emerald-50 border border-emerald-100 text-center">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 mb-2">Revenue</p>
                  <p className="text-3xl font-black text-emerald-600 tracking-tighter">${selectedClient.totalRevenue}</p>
                </div>
                <div className="p-6 rounded-[28px] bg-zinc-50 border border-zinc-100 text-center">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-2">Avg Ticket</p>
                  <p className="text-3xl font-black text-zinc-900 tracking-tighter">
                    ${selectedClient.totalJobs > 0 ? Math.round(selectedClient.totalRevenue / selectedClient.totalJobs) : 0}
                  </p>
                </div>
              </div>

              {/* Address */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400 px-1">Service Address</h3>
                <div className="flex items-start gap-4 p-6 rounded-[28px] bg-zinc-50 border border-zinc-100">
                  <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-zinc-400 shadow-sm shrink-0">
                    <MapPin size={20} />
                  </div>
                  <p className="font-bold text-zinc-700 text-lg leading-relaxed">{selectedClient.address || "No address provided"}</p>
                </div>
              </div>

              {/* History Tabs */}
              <div className="space-y-6">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-400 px-1">Activity History</h3>
                
                <div className="space-y-4">
                  {clientHistory.quotes.length === 0 && clientHistory.messages.length === 0 ? (
                    <div className="text-center py-12 space-y-3">
                      <div className="h-16 w-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-200">
                        <Briefcase size={32} />
                      </div>
                      <p className="text-zinc-400 font-bold italic">No history found for this client.</p>
                    </div>
                  ) : (
                    <>
                      {clientHistory.quotes.map((quote) => (
                        <div key={quote.id} className="flex items-center justify-between p-6 rounded-[28px] border border-zinc-100 bg-white shadow-sm hover:shadow-md transition-all group">
                          <div className="flex items-center gap-4">
                            <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all">
                              <DollarSign size={20} />
                            </div>
                            <div>
                              <p className="font-black text-zinc-900 text-lg tracking-tight">{quote.serviceType}</p>
                              <p className="text-xs text-zinc-400 font-bold uppercase tracking-widest">{quote.date?.toDate().toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-zinc-900 text-xl tracking-tighter">${quote.totalPrice}</p>
                            <div className="flex items-center justify-end gap-1.5 mt-1">
                              <div className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                quote.status === 'confirmed' ? "bg-emerald-500" : "bg-zinc-300"
                              )} />
                              <p className={cn(
                                "text-[10px] font-black uppercase tracking-widest",
                                quote.status === 'confirmed' ? "text-emerald-600" : "text-zinc-400"
                              )}>{quote.status}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                      {clientHistory.messages.map((msg) => (
                        <div key={msg.id} className="flex items-start gap-4 p-6 rounded-[28px] border border-zinc-100 bg-white shadow-sm hover:shadow-md transition-all">
                          <div className="h-12 w-12 rounded-2xl bg-zinc-50 text-zinc-400 flex items-center justify-center shrink-0">
                            <MessageSquare size={20} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-zinc-700 font-medium leading-relaxed">{msg.text}</p>
                            <p className="text-[10px] font-black text-zinc-400 mt-3 uppercase tracking-widest">
                              {msg.timestamp?.toDate().toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="p-8 border-t border-zinc-100 bg-zinc-50/50 flex gap-4">
              <a 
                href={`tel:${selectedClient.phone}`}
                className="btn-secondary flex-1 py-4 flex items-center justify-center gap-3"
              >
                <Phone size={20} /> Call Client
              </a>
              <button 
                onClick={() => {
                  setSelectedClient(null);
                  navigate("/inbox");
                }}
                className="btn-primary flex-1 py-4 flex items-center justify-center gap-3"
              >
                <MessageSquare size={20} /> Send Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
