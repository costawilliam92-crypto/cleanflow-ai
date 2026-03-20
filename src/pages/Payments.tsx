import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, query, where, onSnapshot, orderBy, updateDoc, doc } from "firebase/firestore";
import { 
  DollarSign, 
  Clock, 
  CheckCircle2, 
  FileText, 
  Search,
  ArrowUpRight,
  Filter,
  Download,
  X,
  Sparkles
} from "lucide-react";
import { cn } from "../lib/utils";
import { Booking } from "../types";

export default function Payments() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "paid">("pending");
  const [showInvoice, setShowInvoice] = useState<Booking | null>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, "bookings"),
      where("userId", "==", auth.currentUser.uid),
      where("status", "==", "completed"),
      orderBy("date", "desc")
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking));
      setBookings(list);
    });

    return () => unsubscribe();
  }, []);

  const filteredBookings = bookings.filter(b => {
    if (filter === "all") return true;
    return b.paymentStatus === filter;
  });

  const handleMarkAsPaid = async (id: string) => {
    try {
      await updateDoc(doc(db, "bookings", id), {
        paymentStatus: "paid"
      });
    } catch (err) {
      console.error(err);
    }
  };

  const totalPending = bookings
    .filter(b => b.paymentStatus === "pending")
    .reduce((sum, b) => sum + (b.price || 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-black tracking-tight text-zinc-900">Payments</h1>
          <p className="text-zinc-500 font-medium text-lg">Track your earnings and manage invoices.</p>
        </div>
        
        <div className="flex items-center gap-4 bg-emerald-50 px-8 py-6 rounded-[32px] border border-emerald-100 shadow-sm">
          <div className="h-12 w-12 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
            <DollarSign size={24} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 mb-1">Pending Balance</p>
            <p className="text-3xl font-black text-zinc-900 tracking-tight">${totalPending.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex bg-zinc-100 p-1.5 rounded-2xl">
          {(["pending", "paid", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                filter === f ? "bg-white text-zinc-900 shadow-md" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              {f}
            </button>
          ))}
        </div>
        
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search client..." 
            className="pl-12 pr-6 py-3 rounded-2xl bg-white border border-zinc-100 focus:border-emerald-500 focus:outline-none transition-all font-bold text-sm w-64 shadow-sm"
          />
        </div>
      </div>

      {/* Payments List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredBookings.length > 0 ? (
          filteredBookings.map((booking) => (
            <div 
              key={booking.id}
              className="glass-card p-6 rounded-[32px] border border-zinc-100 hover:border-emerald-200 transition-all group flex flex-col md:flex-row md:items-center gap-6"
            >
              <div className={cn(
                "h-16 w-16 rounded-2xl flex items-center justify-center shrink-0 transition-all",
                booking.paymentStatus === 'paid' ? "bg-emerald-50 text-emerald-500" : "bg-zinc-50 text-zinc-400"
              )}>
                {booking.paymentStatus === 'paid' ? <CheckCircle2 size={28} /> : <Clock size={28} />}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h4 className="text-xl font-black text-zinc-900 tracking-tight truncate">{booking.clientName}</h4>
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md",
                    booking.paymentStatus === 'paid' ? "bg-emerald-50 text-emerald-600" : "bg-orange-50 text-orange-600"
                  )}>
                    {booking.paymentStatus}
                  </span>
                </div>
                <p className="text-sm font-bold text-zinc-500">
                  {new Date(booking.date).toLocaleDateString()} • {booking.time}
                </p>
              </div>

              <div className="text-right md:px-8">
                <p className="text-2xl font-black text-zinc-900 tracking-tight">${(booking.price || 0).toFixed(2)}</p>
                <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Service Fee</p>
              </div>

              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setShowInvoice(booking)}
                  className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 transition-all"
                  title="View Invoice"
                >
                  <FileText size={20} />
                </button>
                {booking.paymentStatus === 'pending' && (
                  <button 
                    onClick={() => handleMarkAsPaid(booking.id)}
                    className="btn-primary px-6 py-3 text-xs flex items-center gap-2"
                  >
                    <DollarSign size={16} /> Mark Paid
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="glass-card p-20 rounded-[40px] border border-zinc-100 text-center space-y-6">
            <div className="h-24 w-24 bg-zinc-50 rounded-[32px] flex items-center justify-center mx-auto text-zinc-200">
              <DollarSign size={48} />
            </div>
            <div className="max-w-xs mx-auto">
              <h3 className="text-2xl font-black text-zinc-900 tracking-tight">No {filter} payments</h3>
              <p className="text-zinc-500 font-medium mt-2">Complete jobs to see them here for payment tracking.</p>
            </div>
          </div>
        )}
      </div>

      {/* Invoice Modal */}
      {showInvoice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-10 space-y-10">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <div className="h-12 w-12 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200 mb-4">
                    <Sparkles size={24} />
                  </div>
                  <h2 className="text-3xl font-black text-zinc-900 tracking-tight uppercase">Invoice</h2>
                  <p className="text-zinc-400 font-bold text-xs tracking-widest uppercase">#{showInvoice.id.slice(0, 8)}</p>
                </div>
                <button 
                  onClick={() => setShowInvoice(null)}
                  className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 transition-all"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-10 border-y border-zinc-100 py-10">
                <div className="space-y-4">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Billed To</p>
                  <div>
                    <p className="text-xl font-black text-zinc-900 tracking-tight">{showInvoice.clientName}</p>
                    <p className="text-sm font-bold text-zinc-500 mt-1">Service Date: {new Date(showInvoice.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="space-y-4 text-right">
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Due Date</p>
                  <div>
                    <p className="text-xl font-black text-zinc-900 tracking-tight">Upon Completion</p>
                    <p className="text-sm font-bold text-zinc-500 mt-1">Status: <span className="text-emerald-600 uppercase">{showInvoice.paymentStatus}</span></p>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex justify-between items-center text-sm font-black text-zinc-400 uppercase tracking-widest px-4">
                  <span>Description</span>
                  <span>Amount</span>
                </div>
                <div className="bg-zinc-50 rounded-3xl p-6 flex justify-between items-center">
                  <div className="space-y-1">
                    <p className="font-black text-zinc-900">{showInvoice.serviceType || "Cleaning Service"}</p>
                    <p className="text-xs font-bold text-zinc-500">Scheduled for {showInvoice.time}</p>
                  </div>
                  <p className="text-xl font-black text-zinc-900">${(showInvoice.price || 0).toFixed(2)}</p>
                </div>
              </div>

              <div className="flex justify-between items-center pt-6 border-t border-zinc-100">
                <div className="space-y-1">
                  <p className="text-3xl font-black text-zinc-900 tracking-tight">${(showInvoice.price || 0).toFixed(2)}</p>
                  <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Total Amount Due</p>
                </div>
                <button className="btn-primary px-8 py-4 flex items-center gap-3">
                  <Download size={20} /> Download PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
