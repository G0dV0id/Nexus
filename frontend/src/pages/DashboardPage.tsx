import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Armchair,
  ShoppingCart,
  Clock,
  Briefcase,
  TrendingUp,
  Zap,
  Users,
  Utensils,
} from "lucide-react";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useDashboardSocket } from "../ws/useDashboardSocket";
import SeatCard from "../components/SeatCard";
import Layout from "../components/Layout";

interface SeatElement {
  id: number;
  name: string;
  status: string;
  category_id?: number;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sublabel,
  color,
  glowClass,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  color: string;
  glowClass: string;
}) {
  return (
    <div
      className={`glass-card p-5 relative overflow-hidden group transition-all duration-300 hover:scale-[1.02] ${glowClass}`}
    >
      <div className={`absolute top-0 right-0 w-24 h-24 rounded-full opacity-10 ${color}`} />
      <div className="flex items-start justify-between relative z-10">
        <div className="flex-1">
          <p className="text-sm text-slate-400 font-medium mb-1">{label}</p>
          <div className="text-2xl font-bold text-white">{value}</div>
          {sublabel && (
            <p className="text-xs text-slate-500 mt-1">{sublabel}</p>
          )}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color} bg-opacity-10`}>
          <Icon size={20} className="text-white" />
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  icon: Icon,
  label,
  to,
  color,
}: {
  icon: React.ElementType;
  label: string;
  to: string;
  color: string;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 w-full glass-card p-4 hover:bg-white/5 transition-all duration-200 hover:scale-[1.02] group">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color} bg-opacity-10 transition group-hover:scale-110`}>
        <Icon size={20} className="text-white" />
      </div>
      <span className="text-sm font-medium text-slate-300 group-hover:text-white transition">
        {label}
      </span>
    </Link>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { connected, timers } = useDashboardSocket();

  const { data: seats = [] } = useQuery<SeatElement[]>({
    queryKey: ["seats"],
    queryFn: () => apiClient.get("/seats").then((r) => r.data),
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ["shifts"],
    queryFn: () => apiClient.get("/shifts").then((r) => r.data),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["fnb-orders"],
    queryFn: () => apiClient.get("/fnb-orders").then((r) => r.data),
  });

  const freeCount = seats.filter((s) => s.status === "free").length;
  const occupiedCount = seats.filter((s) => s.status === "occupied").length;
  const pausedCount = seats.filter((s) => s.status === "paused").length;
  const activeShifts = shifts.filter((s: any) => !s.clock_out).length;
  const pendingOrders = orders.filter((o: any) => o.status === "pending").length;
  const totalRevenueToday = 0; // Would need a dedicated endpoint

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Welcome back, <span className="chromatic-text">{user?.role || "Admin"}</span>
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            Lounge operations at a glance. Live data streaming.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                connected
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              {connected ? "Live" : "Offline"}
            </span>
            <span className="text-xs text-slate-500">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <StatCard
            icon={Armchair}
            label="Free Seats"
            value={freeCount}
            color="bg-emerald-500"
            glowClass="emerald-glow"
          />
          <StatCard
            icon={Armchair}
            label="Occupied"
            value={occupiedCount}
            color="bg-rose-500"
            glowClass="rose-glow"
          />
          <StatCard
            icon={Clock}
            label="Paused"
            value={pausedCount}
            color="bg-amber-500"
            glowClass="amber-glow"
          />
          <StatCard
            icon={Briefcase}
            label="On Shift"
            value={activeShifts}
            color="bg-cyan-500"
            glowClass="cyan-glow"
          />
          <StatCard
            icon={Utensils}
            label="Pending Orders"
            value={pendingOrders}
            color="bg-fuchsia-500"
            glowClass=""
          />
          <StatCard
            icon={TrendingUp}
            label="Revenue"
            value={`$${totalRevenueToday.toFixed(2)}`}
            color="bg-amber-500"
            glowClass="gold-glow"
          />
        </div>

        {/* Quick Actions + Seat Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Quick Actions Sidebar */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Quick Actions
            </h3>
            <QuickAction icon={ShoppingCart} label="New F&B Order" to="/fnb-orders" color="bg-fuchsia-500" />
            <QuickAction icon={Clock} label="Clock In/Out" to="/shifts" color="bg-cyan-500" />
            <QuickAction icon={Users} label="Manage Staff" to="/employees" color="bg-amber-500" />
            <QuickAction icon={Armchair} label="Seat Categories" to="/seat-categories" color="bg-emerald-500" />
            <QuickAction icon={Zap} label="Pricing Override" to="/pricing-overrides" color="bg-rose-500" />
          </div>

          {/* Seat Grid */}
          <div className="lg:col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                Seats
              </h3>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-slate-400">Free</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span className="text-slate-400">Occupied</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-slate-400">Paused</span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {seats.map((seat) => (
                <SeatCard key={seat.id} seat={seat as any} timer={timers[seat.id]} />
              ))}
            </div>
          </div>
        </div>

        {/* Active Orders & Shifts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                Active F&B Orders
              </h3>
              <Link
                to="/fnb-orders"
                className="text-xs text-amber-400 hover:text-amber-300 transition"
              >
                View All →
              </Link>
            </div>
            {orders.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-sm">
                No active orders. Create one from Quick Actions.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin">
                {orders.slice(0, 5).map((order: any) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] transition"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        Order #{order.id}
                      </div>
                      <div className="text-xs text-slate-500">
                        {order.items?.length || 0} items · ${order.total.toFixed(2)}
                      </div>
                    </div>
                    <span
                      className={`status-badge text-xs ${
                        order.status === "pending"
                          ? "status-badge-paused"
                          : order.status === "completed"
                            ? "status-badge-free"
                            : "status-badge-occupied"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active Shifts */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                On Shift
              </h3>
              <Link
                to="/shifts"
                className="text-xs text-amber-400 hover:text-amber-300 transition"
              >
                View All →
              </Link>
            </div>
            {activeShifts === 0 ? (
              <div className="text-center py-8 text-slate-500 text-sm">
                No active shifts. Clock in to start tracking.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin">
                {shifts
                  .filter((s: any) => !s.clock_out)
                  .slice(0, 5)
                  .map((shift: any) => (
                    <div
                      key={shift.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.05] transition"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">
                          Employee #{shift.employee_id}
                        </div>
                        <div className="text-xs text-slate-500">
                          In: {new Date(shift.clock_in).toLocaleTimeString()}
                        </div>
                      </div>
                      <span className="status-badge status-badge-free text-xs">
                        Active
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
