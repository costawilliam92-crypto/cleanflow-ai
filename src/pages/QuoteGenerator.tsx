import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, addDoc, query, where, getDocs, serverTimestamp } from "firebase/firestore";
import { FileText, Send, Calculator, CheckCircle, Sparkles, ChevronLeft, Calendar, MapPin, Home, Bath, User } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Client, Business } from "../types";
import { cn } from "../lib/utils";

export default function QuoteGenerator() {
  const location = useLocation();
  const navigate = useNavigate();
  const [clients, setClients] = useState<Client[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [formData, setFormData] = useState({
    clientId: "",
    serviceType: "Standard clean",
    bedrooms: 2,
    bathrooms: 1,
    suburb: "",
    date: ""
  });
  const [total, setTotal] = useState(0);
  const [isSent, setIsSent] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;
    
    // Fetch clients
    getDocs(query(collection(db, "clients"), where("userId", "==", auth.currentUser.uid)))
      .then(snap => {
        const clientList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
        setClients(clientList);
        
        // Check if clientId was passed in state
        const stateClientId = location.state?.clientId;
        if (stateClientId) {
          setFormData(prev => ({ ...prev, clientId: stateClientId }));
        }
      });

    // Fetch business info for pricing
    getDocs(query(collection(db, "businesses"), where("userId", "==", auth.currentUser.uid)))
      .then(snap => {
        if (!snap.empty) setBusiness(snap.docs[0].data() as Business);
      });
  }, [location.state]);

  useEffect(() => {
    if (!business) return;
    
    let base = 0;
    if (formData.bedrooms === 2) base = business.basePrices["2 Bedroom"] || 120;
    else if (formData.bedrooms === 3) base = business.basePrices["3 Bedroom"] || 150;
    else base = (business.basePrices["3 Bedroom"] || 150) + (formData.bedrooms - 3) * 30;

    const extraBath = (formData.bathrooms - 1) * 20;
    const travel = formData.suburb ? 10 : 0;

    setTotal(base + extraBath + travel);
  }, [formData, business]);

  const handleSendQuote = async () => {
    if (!auth.currentUser || !formData.clientId) return;

    const client = clients.find(c => c.id === formData.clientId);
    if (!client) return;

    try {
      await addDoc(collection(db, "quotes"), {
        userId: auth.currentUser.uid,
        clientId: formData.clientId,
        clientName: client.name,
        serviceType: formData.serviceType,
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms,
        suburb: formData.suburb,
        totalPrice: total,
        status: "sent",
        date: serverTimestamp()
      });

      // Also send a message to the inbox
      const pdfId = Math.floor(Math.random() * 1000000);
      await addDoc(collection(db, "messages"), {
        userId: auth.currentUser.uid,
        clientId: formData.clientId,
        text: `📄 QUOTE_${pdfId}.pdf\n\nHi ${client.name},\n\nHere is your professional quote for a ${formData.bedrooms} Bedroom House Clean.\n\nTotal: $${total}\n\nClick the link above to view the full details.`,
        sender: "business",
        source: "app",
        timestamp: serverTimestamp()
      });

      setIsSent(true);
      setTimeout(() => {
        setIsSent(false);
        navigate("/inbox", { state: { selectedClientId: formData.clientId } });
      }, 1500);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate(-1)}
            className="h-12 w-12 flex items-center justify-center rounded-2xl bg-white border border-zinc-200 text-zinc-400 hover:text-zinc-900 transition-all shadow-sm"
          >
            <ChevronLeft size={24} />
          </button>
          <div>
            <h1 className="text-4xl font-black tracking-tight text-zinc-900">Quote Generator</h1>
            <p className="text-zinc-500 font-medium mt-1">Create and send professional quotes in seconds.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-emerald-600 bg-emerald-50 px-6 py-3 rounded-[20px] font-black text-xs uppercase tracking-widest border border-emerald-100 shadow-sm shadow-emerald-100/50">
          <Sparkles size={18} className="animate-pulse" /> AI Smart Pricing
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Form Section */}
        <div className="lg:col-span-7 space-y-8">
          <div className="glass-card p-10 rounded-[40px] space-y-10 shadow-2xl shadow-zinc-200/50">
            <div className="space-y-8">
              <div className="group">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 group-focus-within:text-emerald-500 transition-colors">
                  <User size={14} /> Select Client
                </label>
                <select
                  className="w-full rounded-[24px] border border-zinc-200 bg-zinc-50/50 px-6 py-5 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all font-bold text-zinc-900 shadow-inner"
                  value={formData.clientId}
                  onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                >
                  <option value="">Choose a client...</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="group">
                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 group-focus-within:text-emerald-500 transition-colors">
                    <FileText size={14} /> Service Type
                  </label>
                  <select
                    className="w-full rounded-[24px] border border-zinc-200 bg-zinc-50/50 px-6 py-5 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all font-bold text-zinc-900 shadow-inner"
                    value={formData.serviceType}
                    onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                  >
                    <option>Standard clean</option>
                    <option>Deep clean</option>
                    <option>Vacate clean</option>
                  </select>
                </div>
                <div className="group">
                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 group-focus-within:text-emerald-500 transition-colors">
                    <MapPin size={14} /> Suburb
                  </label>
                  <input
                    type="text"
                    className="w-full rounded-[24px] border border-zinc-200 bg-zinc-50/50 px-6 py-5 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all font-bold text-zinc-900 shadow-inner"
                    placeholder="e.g. Subiaco"
                    value={formData.suburb}
                    onChange={(e) => setFormData({ ...formData, suburb: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3">
                    <Home size={14} /> Bedrooms
                  </label>
                  <div className="flex items-center gap-4 bg-zinc-50/50 p-2 rounded-[24px] border border-zinc-200 shadow-inner">
                    <button 
                      onClick={() => setFormData(prev => ({ ...prev, bedrooms: Math.max(1, prev.bedrooms - 1) }))}
                      className="h-14 w-14 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center hover:bg-emerald-50 hover:text-emerald-600 transition-all font-black text-xl shadow-sm"
                    >-</button>
                    <span className="flex-1 text-center font-black text-2xl text-zinc-900">{formData.bedrooms}</span>
                    <button 
                      onClick={() => setFormData(prev => ({ ...prev, bedrooms: prev.bedrooms + 1 }))}
                      className="h-14 w-14 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center hover:bg-emerald-50 hover:text-emerald-600 transition-all font-black text-xl shadow-sm"
                    >+</button>
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3">
                    <Bath size={14} /> Bathrooms
                  </label>
                  <div className="flex items-center gap-4 bg-zinc-50/50 p-2 rounded-[24px] border border-zinc-200 shadow-inner">
                    <button 
                      onClick={() => setFormData(prev => ({ ...prev, bathrooms: Math.max(1, prev.bathrooms - 1) }))}
                      className="h-14 w-14 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center hover:bg-emerald-50 hover:text-emerald-600 transition-all font-black text-xl shadow-sm"
                    >-</button>
                    <span className="flex-1 text-center font-black text-2xl text-zinc-900">{formData.bathrooms}</span>
                    <button 
                      onClick={() => setFormData(prev => ({ ...prev, bathrooms: prev.bathrooms + 1 }))}
                      className="h-14 w-14 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center hover:bg-emerald-50 hover:text-emerald-600 transition-all font-black text-xl shadow-sm"
                    >+</button>
                  </div>
                </div>
              </div>

              <div className="group">
                <label className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3 group-focus-within:text-emerald-500 transition-colors">
                  <Calendar size={14} /> Preferred Date
                </label>
                <input
                  type="date"
                  className="w-full rounded-[24px] border border-zinc-200 bg-zinc-50/50 px-6 py-5 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all font-bold text-zinc-900 shadow-inner"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>
            </div>

            <div className="pt-10 border-t border-zinc-100">
              <button
                onClick={handleSendQuote}
                disabled={!formData.clientId || isSent}
                className={cn(
                  "w-full h-20 rounded-[28px] flex items-center justify-center gap-4 font-black transition-all duration-500 shadow-xl active:scale-95",
                  isSent 
                    ? "bg-emerald-500 text-white shadow-emerald-200" 
                    : "bg-zinc-900 text-white hover:bg-emerald-600 shadow-zinc-200 disabled:opacity-50"
                )}
              >
                {isSent ? (
                  <>
                    <CheckCircle size={24} className="animate-bounce" /> Quote Sent Successfully!
                  </>
                ) : (
                  <>
                    <Send size={24} /> Send Professional Quote
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Preview Section */}
        <div className="lg:col-span-5 space-y-6 sticky top-8">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 px-4">Live Preview</h3>
          <div className="bg-white rounded-[48px] shadow-2xl shadow-zinc-200 overflow-hidden border border-zinc-100 flex flex-col min-h-[600px] transition-all duration-500 hover:shadow-emerald-100/50">
            <div className="p-10 bg-zinc-900 text-white flex justify-between items-start relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full -mr-16 -mt-16 blur-3xl" />
              <div className="relative z-10">
                <div className="h-16 w-16 rounded-[24px] bg-emerald-500 flex items-center justify-center mb-6 shadow-lg shadow-emerald-500/20">
                  <FileText size={32} />
                </div>
                <h2 className="text-3xl font-black tracking-tight">QUOTE</h2>
                <p className="text-zinc-400 text-[10px] font-black uppercase tracking-[0.2em] mt-2">
                  #{Math.floor(Math.random() * 10000)}
                </p>
              </div>
              <div className="text-right relative z-10">
                <p className="font-black text-emerald-500 text-2xl tracking-tighter">CleanFlow</p>
                <p className="text-[10px] text-zinc-400 font-black uppercase tracking-[0.2em] mt-1">Premium Services</p>
              </div>
            </div>

            <div className="p-10 flex-1 space-y-10">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3">Client</p>
                  <p className="font-black text-zinc-900 text-xl tracking-tight">
                    {clients.find(c => c.id === formData.clientId)?.name || "Select a client"}
                  </p>
                  <div className="flex items-center gap-2 mt-2 text-zinc-500 font-bold text-sm">
                    <MapPin size={14} className="text-emerald-500" />
                    {formData.suburb || "Suburb not set"}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-3">Date</p>
                  <p className="font-black text-zinc-900 text-lg">{formData.date || "TBD"}</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex justify-between items-center py-6 border-b border-zinc-100">
                  <div>
                    <p className="font-black text-zinc-900 text-lg tracking-tight">{formData.serviceType}</p>
                    <p className="text-xs text-zinc-500 font-bold mt-1 uppercase tracking-widest">{formData.bedrooms} Bed • {formData.bathrooms} Bath</p>
                  </div>
                  <p className="font-black text-zinc-900 text-2xl tracking-tighter">${total}</p>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-between text-xs font-black uppercase tracking-widest text-zinc-400">
                    <span>Base Service</span>
                    <span className="text-zinc-900">${total - (formData.bathrooms - 1) * 20 - (formData.suburb ? 10 : 0)}</span>
                  </div>
                  {formData.bathrooms > 1 && (
                    <div className="flex justify-between text-xs font-black uppercase tracking-widest text-zinc-400">
                      <span>Extra Bathrooms</span>
                      <span className="text-zinc-900">${(formData.bathrooms - 1) * 20}</span>
                    </div>
                  )}
                  {formData.suburb && (
                    <div className="flex justify-between text-xs font-black uppercase tracking-widest text-zinc-400">
                      <span>Travel Fee</span>
                      <span className="text-zinc-900">$10</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-10 bg-zinc-50 border-t border-zinc-100 flex justify-between items-center">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 mb-2">Total Amount</p>
                <p className="text-5xl font-black text-zinc-900 tracking-tighter">${total}</p>
              </div>
              <div className="h-20 w-20 rounded-[28px] bg-white border border-zinc-200 flex items-center justify-center text-zinc-200 shadow-sm">
                <CheckCircle size={40} />
              </div>
            </div>
          </div>
          <p className="text-center text-[10px] font-black text-zinc-400 uppercase tracking-[0.3em]">
            Powered by CleanFlow AI
          </p>
        </div>
      </div>
    </div>
  );
}
