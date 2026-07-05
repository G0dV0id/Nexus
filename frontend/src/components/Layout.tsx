import { type ReactNode, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Briefcase,
  Clock,
  Tags,
  DollarSign,
  History,
  Menu,
  X,
  LogOut,
  ChevronRight,
  CircleDot,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface LayoutProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/fnb-orders", label: "F&B Orders", icon: ShoppingBag },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/employees", label: "Employees", icon: Briefcase },
  { to: "/shifts", label: "Shifts", icon: Clock },
  { to: "/seat-categories", label: "Categories", icon: Tags },
  { to: "/pricing-overrides", label: "Pricing", icon: DollarSign },
  { to: "/history", label: "History", icon: History, adminOnly: true },
];

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === "/dashboard") return location.pathname === path || location.pathname === "/";
    return location.pathname === path || location.pathname.startsWith(path + "/");
  };

  return (
    <div className="flex min-h-screen bg-[#0B0E17] text-slate-300 overflow-hidden">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:relative z-50 h-screen flex-shrink-0 flex flex-col transition-all duration-300 ease-out
          ${mobileOpen ? "left-0" : "-left-full lg:left-0"}
          ${collapsed ? "lg:w-[72px]" : "lg:w-[260px]"}
          w-64
        `}
      >
        {/* Sidebar background with glass effect */}
        <div className="h-full bg-[#13182B]/95 backdrop-blur-xl border-r border-white/[0.06] flex flex-col">
          {/* Brand header */}
          <div className="h-16 flex items-center px-4 border-b border-white/[0.06]">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/5 transition mr-2"
            >
              {collapsed ? <Menu size={18} /> : <X size={18} />}
            </button>
            <div className={`flex items-center gap-3 transition-all duration-300 ${collapsed ? "opacity-0 w-0" : "opacity-100"}`}>
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400/20 to-cyan-400/20 border border-amber-500/20 flex items-center justify-center">
                <CircleDot size={16} className="text-amber-400" />
              </div>
              <span className="text-lg font-bold text-white tracking-tight">
                <span className="text-amber-400">N</span>EXUS
              </span>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 py-4 px-3 space-y-1 scrollbar-thin overflow-y-auto">
            {!collapsed && (
              <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Main
              </div>
            )}
            {navItems.map((item) => {
              if (item.adminOnly && user?.role !== "admin") return null;
              const active = isActive(item.to);
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative tooltip-trigger
                    ${active
                      ? "bg-gradient-to-r from-amber-500/10 to-cyan-500/10 text-amber-300 border border-amber-500/15"
                      : "hover:bg-white/5 hover:text-white border border-transparent"
                    }
                    ${collapsed ? "justify-center" : ""}
                  `}
                >
                  <Icon size={18} className={`flex-shrink-0 ${active ? "text-amber-400" : "text-slate-400 group-hover:text-slate-300"}`} />
                  {!collapsed && (
                    <span className="text-sm font-medium">{item.label}</span>
                  )}
                  {active && !collapsed && (
                    <ChevronRight size={14} className="ml-auto text-amber-400/50 opacity-0 group-hover:opacity-100 transition" />
                  )}
                  {active && collapsed && (
                    <div className="absolute right-0 w-1 h-6 rounded-full bg-amber-400/60" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* User section */}
          <div className="p-3 border-t border-white/[0.06]">
            <button
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5 transition text-left`}
              onClick={() => { logout(); navigate("/login"); }}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500/20 to-amber-500/20 border border-rose-500/20 flex items-center justify-center flex-shrink-0">
                <LogOut size={14} className="text-rose-400" />
              </div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white truncate">Logout</div>
                  <div className="text-xs text-slate-500 capitalize">{user?.role}</div>
                </div>
              )}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-[#1A1F35] text-white text-xs rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-50 border border-white/10 shadow-lg sidebar-tooltip">
                  Logout ({user?.role})
                </div>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Mobile header */}
        <header className="lg:hidden h-14 flex items-center px-4 border-b border-white/[0.06] bg-[#13182B]/60 backdrop-blur-md sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/5 transition"
          >
            <Menu size={20} className="text-slate-300" />
          </button>
          <span className="ml-3 text-lg font-bold">
            <span className="text-amber-400">N</span>EXUS
          </span>
        </header>

        {/* Page content */}
        <div className="flex-1 overflow-auto scrollbar-thin">
          {children}
        </div>
      </main>
    </div>
  );
}
