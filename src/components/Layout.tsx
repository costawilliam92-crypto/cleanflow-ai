import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  MessageSquare, 
  FileText, 
  Users, 
  Settings, 
  LogOut,
  Sparkles,
  Calendar,
  DollarSign
} from "lucide-react";
import { auth } from "../firebase";
import { signOut } from "firebase/auth";
import { cn } from "../lib/utils";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/" },
    { icon: MessageSquare, label: "Inbox", path: "/inbox" },
    { icon: Calendar, label: "Schedule", path: "/schedule" },
    { icon: DollarSign, label: "Payments", path: "/payments" },
    { icon: FileText, label: "Quotes", path: "/quotes" },
    { icon: Users, label: "Clients", path: "/clients" },
    { icon: Settings, label: "Settings", path: "/settings" },
  ];

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-zinc-50 font-sans text-zinc-900 overflow-hidden">
      {/* Sidebar - Desktop Only */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-zinc-200 bg-white">
        <div className="flex h-24 items-center gap-3 px-6 border-b border-zinc-100">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-200 animate-float">
            <Sparkles size={24} />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black tracking-tighter text-zinc-900 leading-none">CleanFlow</span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">AI Assistant</span>
          </div>
        </div>

        <nav className="flex-1 space-y-2 p-6">
          {menuItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition-all duration-300",
                location.pathname === item.path
                  ? "bg-zinc-900 text-white shadow-xl shadow-zinc-900/10 translate-x-1"
                  : "text-zinc-400 hover:bg-emerald-50 hover:text-emerald-600"
              )}
            >
              <item.icon size={20} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-6 border-t border-zinc-100">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-zinc-400 hover:bg-red-50 hover:text-red-600 transition-all duration-300"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </aside>

      {/* Bottom Navigation - Mobile Only */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 flex h-20 items-center justify-start overflow-x-auto no-scrollbar border-t border-zinc-200 bg-white/90 backdrop-blur-lg px-4 pb-safe gap-2">
        {menuItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-2xl px-4 py-1 text-[10px] font-bold transition-all duration-300 shrink-0",
              location.pathname === item.path
                ? "text-emerald-600 scale-110"
                : "text-zinc-400"
            )}
          >
            <div className={cn(
              "flex h-10 w-14 items-center justify-center rounded-2xl transition-all duration-300",
              location.pathname === item.path ? "bg-emerald-50" : "bg-transparent"
            )}>
              <item.icon size={24} />
            </div>
            {item.label}
          </Link>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 lg:p-8 pb-24 lg:pb-8">
        <div className="mx-auto max-w-5xl">
          {children}
        </div>
      </main>
    </div>
  );
}
