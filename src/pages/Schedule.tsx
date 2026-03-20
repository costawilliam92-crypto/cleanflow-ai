import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, query, where, onSnapshot, orderBy, updateDoc, doc, addDoc, serverTimestamp, deleteDoc } from "firebase/firestore";
import { 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  User, 
  ChevronLeft, 
  ChevronRight,
  Plus,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Trash2,
  X,
  Loader2
} from "lucide-react";
import { cn } from "../lib/utils";
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval, parseISO } from "date-fns";
import { Booking } from "../types";

export default function Schedule() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [view, setView] = useState<"list" | "calendar">("list");
  const [filter, setFilter] = useState<"day" | "week" | "month">("day");
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editClientName, setEditClientName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [showTimeSuggestions, setShowTimeSuggestions] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState<Booking | null>(null);
  const [isPaidSelection, setIsPaidSelection] = useState<boolean | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addName, setAddName] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addAddress, setAddAddress] = useState("");
  const [addService, setAddService] = useState("House clean");
  const [addDate, setAddDate] = useState(new Date().toISOString().split('T')[0]);
  const [addTime, setAddTime] = useState("10:00");
  const [addPrice, setAddPrice] = useState("");
  const [addNotes, setAddNotes] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [calFilterDay, setCalFilterDay] = useState<string | null>(null);

  const monthDays = (() => {
    const start = startOfMonth(selectedDate);
    const end = endOfMonth(selectedDate);
    const days = [];
    let curr = new Date(start);
    // Adjust to start of week (Monday)
    const dayOfWeek = curr.getDay();
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    curr.setDate(curr.getDate() - diff);

    while (curr <= end || days.length % 7 !== 0) {
      days.push(new Date(curr));
      curr.setDate(curr.getDate() + 1);
      if (days.length > 42) break; // Safety break
    }
    return days;
  })();

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, "bookings"),
      where("userId", "==", auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const bookingList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking));
      // Sort in memory to avoid needing composite indexes in Firestore
      const sortedList = bookingList.sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date);
        if (dateCompare !== 0) return dateCompare;
        return a.time.localeCompare(b.time);
      });
      setBookings(sortedList);
    }, (err) => {
      console.error("Schedule Subscription Error:", err);
    });

    return () => unsubscribe();
  }, []);

  const filteredBookings = bookings.filter(b => {
    const bDate = parseISO(b.date);
    
    if (view === "calendar") return true; // Show all for calendar, we'll filter per day in the grid

    if (filter === "day") {
      return bDate.toDateString() === selectedDate.toDateString();
    }
    
    if (filter === "week") {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = endOfWeek(selectedDate, { weekStartsOn: 1 });
      return isWithinInterval(bDate, { start, end });
    }
    
    if (filter === "month") {
      const start = startOfMonth(selectedDate);
      const end = endOfMonth(selectedDate);
      return isWithinInterval(bDate, { start, end });
    }
    
    return false;
  });

  const generateDemoData = async () => {
    if (!auth.currentUser) return;
    setIsGenerating(true);
    
    const demoBookings = [
      {
        clientName: "Alice Smith",
        address: "45 Terrace Rd, Perth",
        serviceType: "End of Lease",
        date: new Date().toISOString().split('T')[0],
        time: "09:00",
        status: "scheduled",
        notes: "Key is under the mat",
        price: 350
      },
      {
        clientName: "Bob Johnson",
        address: "12 Marine Pde, Cottesloe",
        serviceType: "Regular Clean",
        date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
        time: "14:00",
        status: "scheduled",
        notes: "Beware of the dog",
        price: 120
      },
      {
        clientName: "Charlie Brown",
        address: "88 High St, Fremantle",
        serviceType: "Deep Clean",
        date: new Date(Date.now() + 172800000).toISOString().split('T')[0], // Day after tomorrow
        time: "10:30",
        status: "scheduled",
        notes: "Focus on kitchen cabinets",
        price: 280
      }
    ];

    try {
      for (const b of demoBookings) {
        await addDoc(collection(db, "bookings"), {
          ...b,
          userId: auth.currentUser.uid,
          timestamp: serverTimestamp()
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddJob = async () => {
    if (!auth.currentUser || !addName.trim() || !addDate || !addTime) return;
    setIsAdding(true);
    try {
      await addDoc(collection(db, "bookings"), {
        clientName: addName.trim(),
        phone: addPhone.trim(),
        address: addAddress.trim(),
        serviceType: addService,
        date: addDate,
        time: addTime,
        price: parseFloat(addPrice) || 0,
        notes: addNotes.trim(),
        status: "scheduled",
        paymentStatus: "pending",
        userId: auth.currentUser.uid,
        timestamp: serverTimestamp(),
      });
      setShowAddModal(false);
      setAddName(""); setAddPhone(""); setAddAddress(""); setAddService("House clean");
      setAddDate(new Date().toISOString().split('T')[0]); setAddTime("10:00");
      setAddPrice(""); setAddNotes("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsAdding(false);
    }
  };

  const nextPeriod = () => {
    const next = new Date(selectedDate);
    if (filter === "day") next.setDate(selectedDate.getDate() + 1);
    else if (filter === "week") next.setDate(selectedDate.getDate() + 7);
    else if (filter === "month") next.setMonth(selectedDate.getMonth() + 1);
    setSelectedDate(next);
  };

  const prevPeriod = () => {
    const prev = new Date(selectedDate);
    if (filter === "day") prev.setDate(selectedDate.getDate() - 1);
    else if (filter === "week") prev.setDate(selectedDate.getDate() - 7);
    else if (filter === "month") prev.setMonth(selectedDate.getMonth() - 1);
    setSelectedDate(prev);
  };

  const handleToggleStatus = async (booking: Booking) => {
    console.log("Starting status change for:", booking.id);
    
    if (booking.status === 'completed') {
      if (window.confirm("Do you want to revert this job to 'Scheduled'?")) {
        try {
          await updateDoc(doc(db, "bookings", booking.id), {
            status: 'scheduled',
            paymentStatus: 'pending'
          });
          console.log("Status reverted successfully");
        } catch (err) {
          console.error("Error reverting status:", err);
          alert("Error updating status. Please check your connection.");
        }
      }
      return;
    }

    setShowCompletionModal(booking);
    setIsPaidSelection(null);
  };

  const confirmCompletion = async () => {
    if (!showCompletionModal || isPaidSelection === null) return;
    
    setIsUpdating(true);
    try {
      await updateDoc(doc(db, "bookings", showCompletionModal.id), {
        status: 'completed',
        paymentStatus: isPaidSelection ? 'paid' : 'pending'
      });
      setShowCompletionModal(null);
      setIsPaidSelection(null);
    } catch (err) {
      console.error("Error completing job:", err);
      alert("Error updating status.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleEdit = (booking: Booking) => {
    setEditingBooking(booking);
    setEditDate(booking.date);
    setEditTime(booking.time);
    setEditClientName(booking.clientName);
    setEditAddress(booking.address);
    setEditPrice(booking.price?.toString() || "");
    setEditNotes(booking.notes || "");
    setShowEditModal(true);
  };

  const handleUpdateBooking = async () => {
    if (!editingBooking || !auth.currentUser) return;
    
    setIsUpdating(true);
    try {
      await updateDoc(doc(db, "bookings", editingBooking.id), {
        date: editDate,
        time: editTime,
        clientName: editClientName,
        address: editAddress,
        price: parseFloat(editPrice) || 0,
        notes: editNotes
      });
      setShowEditModal(false);
      setEditingBooking(null);
    } catch (err) {
      console.error("Error updating booking:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const timeSuggestions = Array.from({ length: 24 * 2 }, (_, i) => {
    const hour = Math.floor(i / 2);
    const minute = i % 2 === 0 ? "00" : "30";
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour}:${minute} ${ampm}`;
  });

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight text-zinc-900">Schedule</h1>
          <p className="text-zinc-500 font-medium text-lg">Manage your upcoming cleaning jobs.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-zinc-900 text-white text-xs font-black uppercase tracking-widest hover:bg-emerald-500 transition-all"
          >
            <Plus size={16} /> Add Job
          </button>
          <div className="flex bg-zinc-100 p-1 rounded-2xl">
            <button 
              onClick={() => setView("list")}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                view === "list" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              List
            </button>
            <button 
              onClick={() => setView("calendar")}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                view === "calendar" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-400 hover:text-zinc-600"
              )}
            >
              Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Date Selector & Filters */}
      {view === "list" && (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="flex bg-zinc-100 p-1 rounded-2xl">
              {(["day", "week", "month"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all",
                    filter === f ? "bg-white text-emerald-600 shadow-sm" : "text-zinc-400 hover:text-zinc-600"
                  )}
                >
                  {f === 'day' ? 'Day' : f === 'week' ? 'Week' : 'Month'}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-card p-6 rounded-[32px] flex items-center justify-between border border-zinc-100">
            <button 
              onClick={prevPeriod}
              className="h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-zinc-100 text-zinc-400 transition-all"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="text-center">
              <h3 className="text-xl font-black text-zinc-900 tracking-tight">
                {filter === "day" && selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                {filter === "week" && `Week of ${startOfWeek(selectedDate, { weekStartsOn: 1 }).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
                {filter === "month" && selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h3>
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mt-1">
                {filteredBookings.length} jobs {filter === "day" ? "scheduled" : `this ${filter}`}
              </p>
            </div>
            <button 
              onClick={nextPeriod}
              className="h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-zinc-100 text-zinc-400 transition-all"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </div>
      )}

      {view === "calendar" && (
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-[32px] flex items-center justify-between border border-zinc-100">
            <button 
              onClick={() => {
                const prev = new Date(selectedDate);
                prev.setMonth(selectedDate.getMonth() - 1);
                setSelectedDate(prev);
              }}
              className="h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-zinc-100 text-zinc-400 transition-all"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="text-center">
              <h3 className="text-xl font-black text-zinc-900 tracking-tight">
                {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h3>
            </div>
            <button 
              onClick={() => {
                const next = new Date(selectedDate);
                next.setMonth(selectedDate.getMonth() + 1);
                setSelectedDate(next);
              }}
              className="h-12 w-12 flex items-center justify-center rounded-2xl hover:bg-zinc-100 text-zinc-400 transition-all"
            >
              <ChevronRight size={24} />
            </button>
          </div>

          <div className="glass-card rounded-[40px] border border-zinc-100 overflow-hidden">
            <div className="grid grid-cols-7 border-b border-zinc-100 bg-zinc-50/50">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <div key={day} className="py-4 text-center text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.map((day, i) => {
                const isCurrentMonth = day.getMonth() === selectedDate.getMonth();
                const isToday = day.toDateString() === new Date().toDateString();
                const dayBookings = bookings.filter(b => parseISO(b.date).toDateString() === day.toDateString());

                return (
                  <div 
                    key={i} 
                    className={cn(
                      "min-h-[140px] p-3 border-r border-b border-zinc-100 last:border-r-0 transition-all hover:bg-zinc-50/50 cursor-pointer",
                      !isCurrentMonth && "bg-zinc-50/30 opacity-40",
                      calFilterDay === day.toISOString().split('T')[0] && "bg-emerald-50 ring-1 ring-emerald-200"
                    )}
                    onClick={() => {
                      const dStr = day.toISOString().split('T')[0];
                      setCalFilterDay(calFilterDay === dStr ? null : dStr);
                      setSelectedDate(day);
                      setView("list");
                      setFilter("day");
                    }}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className={cn(
                        "h-7 w-7 flex items-center justify-center rounded-full text-xs font-black",
                        isToday ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200" : "text-zinc-900"
                      )}>
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayBookings.slice(0, 3).map(b => (
                        <button
                          key={b.id}
                          onClick={() => handleEdit(b)}
                          className={cn(
                            "w-full text-left px-2 py-1.5 rounded-lg text-[9px] font-bold truncate transition-all hover:scale-[1.02]",
                            b.status === 'completed' ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"
                          )}
                        >
                          {b.time} {b.clientName}
                        </button>
                      ))}
                      {dayBookings.length > 3 && (
                        <p className="text-[9px] font-black text-zinc-400 uppercase tracking-widest text-center pt-1">
                          + {dayBookings.length - 3} more
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Bookings List */}
      {view === "list" && (
        <div className="space-y-4">
          {filteredBookings.length > 0 ? (
            filteredBookings.map((booking) => (
              <div 
                key={booking.id} 
                className="glass-card p-8 rounded-[32px] border border-zinc-100 hover:border-emerald-200 transition-all group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-6">
                  <span className={cn(
                    "text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-lg",
                    booking.status === 'scheduled' ? 'bg-emerald-50 text-emerald-600' : 
                    booking.status === 'completed' ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
                  )}>
                    {booking.status}
                  </span>
                </div>

                <div className="flex flex-col md:flex-row md:items-center gap-8">
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-zinc-100 text-zinc-400 group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-sm shrink-0">
                    <Clock size={32} />
                  </div>

                  <div className="flex-1 space-y-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <h4 className="text-2xl font-black text-zinc-900 tracking-tight">{booking.time}</h4>
                        {filter !== "day" && (
                          <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest bg-zinc-100 px-2 py-1 rounded-md">
                            {new Date(booking.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-zinc-500">
                        <User size={16} />
                        <span className="font-bold">{booking.clientName}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-start gap-3 text-sm font-medium text-zinc-600">
                        <MapPin className="mt-1 text-emerald-500" size={18} />
                        <span>{booking.address}</span>
                      </div>
                      <div className="flex items-start gap-3 text-sm font-medium text-zinc-600">
                        <AlertCircle className="mt-1 text-zinc-400" size={18} />
                        <span>{booking.notes || "No special notes"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <button 
                      onClick={() => handleEdit(booking)}
                      className="btn-secondary px-6 py-3 text-xs w-full sm:w-auto"
                    >
                      Edit
                    </button>
                    <button 
                      onClick={() => {
                        console.log("Button clicked for booking:", booking.id);
                        handleToggleStatus(booking);
                      }}
                      className={cn(
                        "px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all w-full sm:w-auto flex items-center justify-center gap-2 shadow-lg",
                        booking.status === 'scheduled' 
                          ? "bg-emerald-500 text-white shadow-emerald-200 hover:bg-emerald-600" 
                          : "bg-zinc-100 text-zinc-400 hover:bg-emerald-500 hover:text-white"
                      )}
                    >
                      <CheckCircle2 size={16} />
                      {booking.status === 'scheduled' ? "Mark as Complete" : "Completed"}
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="glass-card p-20 rounded-[40px] border border-zinc-100 text-center space-y-6">
              <div className="h-24 w-24 bg-zinc-50 rounded-[32px] flex items-center justify-center mx-auto text-zinc-200">
                <CalendarIcon size={48} />
              </div>
              <div className="max-w-xs mx-auto">
                <h3 className="text-2xl font-black text-zinc-900 tracking-tight">No jobs today</h3>
                <p className="text-zinc-500 font-medium mt-2">Enjoy your free time or schedule a new job through the Inbox.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Completion Confirmation Modal */}
      {showCompletionModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div 
            className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            onClick={() => setShowCompletionModal(null)}
          />
          <div className="relative w-full max-w-md bg-white rounded-[40px] p-8 shadow-2xl space-y-8 animate-in fade-in zoom-in duration-300">
            <div className="h-20 w-20 bg-emerald-50 rounded-3xl flex items-center justify-center mx-auto text-emerald-500">
              <CheckCircle2 size={40} />
            </div>
            
            <div className="text-center space-y-2">
              <h2 className="text-3xl font-black text-zinc-900 tracking-tight">Complete Job?</h2>
              <p className="text-zinc-500 font-medium">
                Confirm that the job for <span className="text-zinc-900 font-bold">{showCompletionModal.clientName}</span> is finished.
              </p>
            </div>

            <div className="space-y-4">
              <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest text-center">Has the job been paid?</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setIsPaidSelection(true)}
                  className={cn(
                    "flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border-2",
                    isPaidSelection === true 
                      ? "bg-emerald-500 text-white border-emerald-500 shadow-lg shadow-emerald-200" 
                      : "bg-white text-zinc-400 border-zinc-100 hover:border-emerald-200"
                  )}
                >
                  Yes, Paid
                </button>
                <button 
                  onClick={() => setIsPaidSelection(false)}
                  className={cn(
                    "flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border-2",
                    isPaidSelection === false 
                      ? "bg-orange-500 text-white border-orange-500 shadow-lg shadow-orange-200" 
                      : "bg-white text-zinc-400 border-zinc-100 hover:border-orange-200"
                  )}
                >
                  No, Pending
                </button>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button 
                onClick={() => setShowCompletionModal(null)}
                className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-zinc-400 hover:bg-zinc-100 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={confirmCompletion}
                disabled={isPaidSelection === null || isUpdating}
                className="flex-1 py-4 rounded-2xl bg-zinc-900 text-white font-black text-xs uppercase tracking-widest shadow-lg shadow-zinc-200 hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100"
              >
                {isUpdating ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Booking Modal */}
      {showEditModal && editingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div 
            className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            onClick={() => setShowEditModal(false)}
          />
          <div className="relative w-full max-w-lg bg-white rounded-[40px] p-8 shadow-2xl space-y-8 animate-in fade-in zoom-in duration-300 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h2 className="text-3xl font-black text-zinc-900 tracking-tight">Edit Job</h2>
                <p className="text-zinc-500 font-medium">Reschedule or update job details.</p>
              </div>
              <button 
                onClick={() => setShowEditModal(false)}
                className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Client Name</label>
                <div className="relative">
                  <User className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    type="text" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    placeholder="Client name"
                    value={editClientName}
                    onChange={(e) => setEditClientName(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Date</label>
                <div className="relative">
                  <CalendarIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    type="date" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2 relative">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Time</label>
                <div className="relative">
                  <Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                  <input 
                    type="text" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    placeholder="e.g. 10:30 AM"
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    onFocus={() => setShowTimeSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowTimeSuggestions(false), 200)}
                  />
                </div>
                {showTimeSuggestions && (
                  <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto bg-white border border-zinc-100 rounded-2xl shadow-xl no-scrollbar">
                    {timeSuggestions.map((time) => (
                      <button
                        key={time}
                        className="w-full text-left px-6 py-3 text-sm font-bold text-zinc-600 hover:bg-emerald-50 hover:text-emerald-600 transition-all border-b border-zinc-50 last:border-0"
                        onClick={() => {
                          setEditTime(time);
                          setShowTimeSuggestions(false);
                        }}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Address</label>
                <div className="relative">
                  <MapPin className="absolute left-5 top-5 text-zinc-400" size={18} />
                  <textarea 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[100px]"
                    placeholder="Enter address..."
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Price</label>
                <div className="relative">
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span>
                  <input 
                    type="number" 
                    className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-10 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all"
                    placeholder="0.00"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Notes (Optional)</label>
                <textarea 
                  className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[80px]"
                  placeholder="Any special instructions..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button 
                onClick={handleUpdateBooking}
                disabled={isUpdating}
                className="btn-primary w-full py-5 rounded-[24px] flex items-center justify-center gap-3 text-lg shadow-xl shadow-emerald-200 disabled:opacity-50"
              >
                {isUpdating ? (
                  <Loader2 size={24} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={24} />
                )}
                {isUpdating ? "Updating..." : "Save Changes"}
              </button>

              <button 
                onClick={async () => {
                  if (!editingBooking) return;
                  if (window.confirm("Are you sure you want to delete this job?")) {
                    setIsUpdating(true);
                    try {
                      await deleteDoc(doc(db, "bookings", editingBooking.id));
                      setShowEditModal(false);
                      setEditingBooking(null);
                    } catch (err) {
                      console.error("Error deleting booking:", err);
                      alert("Error deleting the job.");
                    } finally {
                      setIsUpdating(false);
                    }
                  }
                }}
                disabled={isUpdating}
                className="w-full py-4 rounded-[24px] text-red-500 font-black uppercase tracking-widest text-xs hover:bg-red-50 transition-all disabled:opacity-50"
              >
                Delete Job
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add Job Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-[40px] p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in duration-300 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-black text-zinc-900 tracking-tight">New Job</h2>
                <p className="text-zinc-500 font-medium">Add a booking manually.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="h-12 w-12 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 hover:bg-zinc-200 transition-all"><X size={24} /></button>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Client Name *</label>
                <div className="relative"><User className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} /><input type="text" className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="e.g. Sarah Johnson" value={addName} onChange={(e) => setAddName(e.target.value)} /></div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Phone</label>
                <input type="tel" className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="+61 400 000 000" value={addPhone} onChange={(e) => setAddPhone(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Address</label>
                <div className="relative"><MapPin className="absolute left-5 top-5 text-zinc-400" size={18} /><textarea className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[80px]" placeholder="123 Main St, Subiaco" value={addAddress} onChange={(e) => setAddAddress(e.target.value)} /></div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Service Type</label>
                <select className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" value={addService} onChange={(e) => setAddService(e.target.value)}>
                  <option>House clean</option><option>Vacate clean</option><option>Deep clean</option><option>Office clean</option><option>Spring clean</option><option>End of Lease</option><option>Regular Clean</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Date *</label>
                  <div className="relative"><CalendarIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} /><input type="date" className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" value={addDate} onChange={(e) => setAddDate(e.target.value)} /></div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Time *</label>
                  <div className="relative"><Clock className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} /><input type="time" className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-14 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" value={addTime} onChange={(e) => setAddTime(e.target.value)} /></div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Price ($)</label>
                <div className="relative"><span className="absolute left-5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span><input type="number" className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 pl-10 pr-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all" placeholder="0" value={addPrice} onChange={(e) => setAddPrice(e.target.value)} /></div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-400 ml-2">Notes (Optional)</label>
                <textarea className="w-full rounded-2xl border border-zinc-100 bg-zinc-50 py-4 px-6 font-bold text-zinc-900 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all min-h-[80px]" placeholder="Special instructions..." value={addNotes} onChange={(e) => setAddNotes(e.target.value)} />
              </div>
            </div>
            <button onClick={handleAddJob} disabled={isAdding || !addName.trim()} className="btn-primary w-full py-5 rounded-[24px] flex items-center justify-center gap-3 text-lg shadow-xl shadow-emerald-200 disabled:opacity-50">
              {isAdding ? <Loader2 size={24} className="animate-spin" /> : <Plus size={24} />}
              {isAdding ? "Adding..." : "Add Job"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
