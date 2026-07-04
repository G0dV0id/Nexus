import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useDashboardSocket } from "../ws/useDashboardSocket";
import SeatCard from "../components/SeatCard";
import type { Seat } from "../types/seat";

function fetchSeats(): Promise<Seat[]> {
  return apiClient.get("/seats").then((res) => res.data);
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const { connected, timers } = useDashboardSocket();
  const {
    data: seats,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["seats"],
    queryFn: fetchSeats,
  });

  const freeCount = seats?.filter((s) => s.status === "free").length ?? 0;
  const occupiedCount = seats?.filter((s) => s.status === "occupied").length ?? 0;
  const pausedCount = seats?.filter((s) => s.status === "paused").length ?? 0;

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-cyan-400">Nexus Dashboard</h1>
          <Link to="/customers" className="text-sm text-slate-300 hover:text-white">Customers</Link>
          {user?.role === "admin" && (
            <Link to="/history" className="text-sm text-slate-300 hover:text-white">History</Link>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className={`text-xs px-2 py-1 rounded ${connected ? "bg-green-600" : "bg-red-600"}`}>{connected ? "Live" : "Offline"}</span>
          <span className="text-sm text-slate-300">Role: {user?.role}</span>
          <button onClick={logout} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-sm font-medium transition">Logout</button>
        </div>
      </header>

      <main className="p-6">
        <div className="flex gap-4 mb-6">
          <div className="px-4 py-2 bg-green-500/20 border border-green-500/30 rounded-lg text-green-400">
            Free: <span className="font-bold">{freeCount}</span>
          </div>
          <div className="px-4 py-2 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400">
            Occupied: <span className="font-bold">{occupiedCount}</span>
          </div>
          <div className="px-4 py-2 bg-yellow-500/20 border border-yellow-500/30 rounded-lg text-yellow-400">
            Paused: <span className="font-bold">{pausedCount}</span>
          </div>
        </div>

        {isLoading && <p className="text-slate-400">Loading seats...</p>}
        {error && <p className="text-red-400">Failed to load seats</p>}

        {seats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
            {seats.map((seat) => (
              <SeatCard key={seat.id} seat={seat} timer={timers[seat.id]} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

