import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { collection, query, where, getDocs, limit, orderBy, doc, onSnapshot } from "firebase/firestore";
import { 
  MessageSquare, 
  FileText, 
  CheckCircle2, 
  DollarSign,
  Plus,
  ArrowRight,
  Settings as SettingsIcon,
  Sparkles,
  Zap,
  TrendingUp,
  ShieldCheck
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../lib/utils";
import { Business } from "../types";

export default function Dashboard() {
  const [businessInfo, setBusinessInfo] = useState<Business | null>(null);
  const [stats, setStats] = useState({
    messages: 0,
    quotes: 0,
    jobs: 0,
    revenue: 0,
    pending: 0
  });
  const [recentJobs, setRecentJobs] = useState<any[]>([]);

  useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch business info
    const unsubscribeBusiness = onSnapshot(doc(db, "businesses", auth.currentUser.uid), (snap) => {
      if (snap.exists()) setBusinessInfo(snap.data() as Business);
    });

    const fetchStats = async () => {
      try {
        const uid = auth.currentUser!.uid;
        
        // Fetch Messages count (today)
        const messagesSnap = await getDocs(query(
          collection(db, "messages"),
          where("userId", "==", uid)
        )).catch(e => { console.error("Error fetching messages:", e); throw e; });
        
        // Fetch Quotes count (today)
        const quotesSnap = await getDocs(query(
          collection(db, "quotes"),
          where("userId", "==", uid)
        )).catch(e => { console.error("Error fetching quotes:", e); throw e; });
        
        // Fetch Bookings count
        const bookingsSnap = await getDocs(query(
          collection(db, "bookings"),
          where("userId", "==", uid)
        )).catch(e => { console.error("Error fetching bookings:", e); throw e; });

        const bookings = bookingsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any));
        const confirmedJobs = bookings.filter(b => b.status === "scheduled");
        const completedJobs = bookings.filter(b => b.status === "completed");
        
        const totalRevenue = completedJobs
          .filter(b => b.paymentStatus === "paid")
          .reduce((acc, b) => acc + (b.price || 0), 0);
          
        const pendingRevenue = completedJobs
          .filter(b => b.paymentStatus === "pending")
          .reduce((acc, b) => acc + (b.price || 0), 0);

        setStats({
          messages: messagesSnap.size,
          quotes: quotesSnap.size,
          jobs: confirmedJobs.length,
          revenue: totalRevenue,
          pending: pendingRevenue
        });

        const todayStr = new Date().toISOString().split('T')[0];
        const recentJobsList = confirmedJobs
          .filter(b => b.date === todayStr)
          .sort((a, b) => (a.time || "").localeCompare(b.time || ""))
          .slice(0, 5)
          .map(b => ({
            id: b.id,
            name: b.clientName,
            service: b.serviceType,
            time: b.time,
            status: "Confirmed"
          }));

        setRecentJobs(recentJobsList);
      } catch (err) {
        console.error("Error fetching stats:", err);
      }
    };

    fetchStats();

    return () => unsubscribeBusiness();
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-4xl font-black tracking-tight text-zinc-900">
            Good morning, <span className="text-emerald-500">{auth.currentUser?.displayName?.split(' ')[0] || "William"}</span>
          </h1>
          <p className="text-zinc-500 font-medium text-lg">Your business is thriving. Here's the latest update.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/quotes" className="btn-primary flex items-center gap-2 px-6">
            <Plus size={20} /> New Quote
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          icon={MessageSquare} 
          label="Today's messages" 
          value={stats.messages} 
          subValue="New inquiries"
          color="bg-emerald-500"
          trend="+12%"
        />
        <StatCard 
          icon={FileText} 
          label="Quotes sent" 
          value={stats.quotes} 
          subValue="Pending review"
          color="bg-zinc-900"
          trend="+5"
        />
        <StatCard 
          icon={CheckCircle2} 
          label="Jobs booked" 
          value={stats.jobs} 
          subValue="Upcoming"
          color="bg-emerald-500"
          trend="+3"
        />
        <StatCard 
          icon={DollarSign} 
          label="Pending" 
          value={`$${stats.pending}`} 
          subValue="Awaiting payment"
          color="bg-zinc-900"
          trend="+$240"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Jobs */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between px-2">
            <h3 className="text-xl font-black text-zinc-900 tracking-tight">Today's Schedule</h3>
            <Link to="/schedule" className="text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 transition-colors">
              View full calendar <ArrowRight size={14} />
            </Link>
          </div>
          
          <div className="glass-card rounded-[32px] overflow-hidden border border-zinc-100">
            <div className="divide-y divide-zinc-100">
              {recentJobs.length > 0 ? recentJobs.map((job) => (
                <div key={job.id} className="flex items-center justify-between p-6 hover:bg-emerald-50/30 transition-all cursor-pointer group">
                  <div className="flex items-center gap-5">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 font-black text-zinc-400 group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-sm">
                      {job.name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-zinc-900 text-lg tracking-tight group-hover:text-emerald-600 transition-colors">{job.name}</p>
                      <p className="text-sm text-zinc-500 font-medium">{job.service}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-zinc-900 text-lg tracking-tighter">{job.time}</p>
                    <div className="flex items-center justify-end gap-2 mt-1">
                      <div className={cn(
                        "h-2 w-2 rounded-full animate-pulse",
                        job.status === 'Confirmed' ? 'bg-emerald-500' : 'bg-orange-500'
                      )} />
                      <p className={`text-[10px] font-black uppercase tracking-widest ${job.status === 'Confirmed' ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {job.status}
                      </p>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="p-12 text-center space-y-4">
                  <div className="h-16 w-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto text-zinc-300">
                    <CheckCircle2 size={32} />
                  </div>
                  <p className="text-zinc-500 font-medium">No jobs scheduled for today.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions & Tips */}
        <div className="space-y-8">
          <div className="space-y-6">
            <h3 className="text-xl font-black text-zinc-900 tracking-tight px-2">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-4">
              <QuickAction to="/quotes" icon={Plus} label="New Quote" />
              <QuickAction to="/payments" icon={DollarSign} label="Payments" />
              <QuickAction to="/clients" icon={UsersIcon} label="Clients" />
              <QuickAction to="/settings" icon={SettingsIcon} label="Settings" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, subValue, color, trend }: any) {
  return (
    <div className="glass-card p-8 rounded-[32px] border border-zinc-100 hover:border-emerald-200 transition-all group">
      <div className="flex justify-between items-start mb-6">
        <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-zinc-200 group-hover:scale-110 transition-transform ${color}`}>
          <Icon size={24} />
        </div>
        <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
          {trend}
        </span>
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-zinc-400 mb-1">{label}</p>
        <h4 className="text-3xl font-black text-zinc-900 tracking-tighter">{value}</h4>
        <p className="mt-2 text-xs text-zinc-500 font-medium">{subValue}</p>
      </div>
    </div>
  );
}

function QuickAction({ to, icon: Icon, label }: any) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center justify-center gap-3 glass-card p-6 rounded-[24px] border border-zinc-100 hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-100 transition-all group"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-50 text-zinc-400 group-hover:bg-emerald-500 group-hover:text-white transition-all">
        <Icon size={20} />
      </div>
      <span className="text-xs font-bold uppercase tracking-widest text-zinc-500 group-hover:text-zinc-900 transition-colors">{label}</span>
    </Link>
  );
}

function UsersIcon({ size }: { size: number }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      strokeLinejoin="round"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
