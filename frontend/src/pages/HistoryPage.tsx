import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock, TrendingUp, Calendar } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";
import type { Session } from "../types/session";
import Pagination from "../components/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";

export default function HistoryPage() {
  usePageTitle("Session History");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 10;

  const { data: sessions } = useQuery<Session[]>({
    queryKey: ["history", from, to],
    queryFn: () => {
      const params: Record<string, string> = { status: "completed" };
      if (from) params.from_date = new Date(from).toISOString();
      if (to) params.to_date = new Date(to).toISOString();
      return apiClient.get("/sessions", { params }).then((r) => r.data);
    },
  });

  const totalRevenue = sessions?.reduce((sum, s) => sum + (s.cost ?? 0), 0) ?? 0;
  const totalSeconds = sessions?.reduce((sum, s) => sum + (s.duration ?? 0), 0) ?? 0;
  const totalHours = Math.floor(totalSeconds / 3600);
  const remainingMins = Math.floor((totalSeconds % 3600) / 60);

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            <Clock className="inline mr-2 text-emerald-400" size={24} />
            Session History
          </h1>
          <p className="text-slate-400 text-sm mt-1">Review past sessions and revenue</p>
        </div>

        {/* Stats + Filters */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Session History</h3>
            <span className="text-xs text-slate-500 px-2 py-0.5 rounded-full bg-white/[0.03] border border-white/5">
              {from || to ? `${from ? new Date(from).toLocaleDateString() : 'All'} – ${to ? new Date(to).toLocaleDateString() : 'All'}` : 'All Time'}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="glass-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="text-emerald-400" size={24} />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">${(totalRevenue / 100).toFixed(2)}</div>
              <div className="text-xs text-slate-400">Total Revenue</div>
            </div>
          </div>
          <div className="glass-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Clock className="text-amber-400" size={24} />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{totalHours}h {remainingMins}m</div>
              <div className="text-xs text-slate-400">Total Duration</div>
            </div>
          </div>
          <div className="glass-card p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center">
              <Calendar className="text-cyan-400" size={24} />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{sessions?.length ?? 0}</div>
              <div className="text-xs text-slate-400">Sessions</div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="glass-card p-4 mb-6 flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-400">From:</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="p-2 rounded-xl bg-white/[0.05] border border-white/10 text-white text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-400">To:</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="p-2 rounded-xl bg-white/[0.05] border border-white/10 text-white text-sm" />
          </div>
          {(from || to) && (
            <button onClick={() => { setFrom(""); setTo(""); }} className="text-sm text-amber-400 hover:text-amber-300 transition">
              Clear filters
            </button>
          )}
        </div>

        {/* Sessions */}
        <div className="space-y-3">
          {(sessions || []).slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((s) => (
            <div key={s.id} className="glass-card p-5 flex items-center justify-between hover:bg-white/[0.03] transition">
              <div>
                <div className="font-bold text-white">Seat #{s.seat_id}</div>
                <div className="text-sm text-slate-400">
                  {new Date(s.start_time).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-emerald-400">${((s.cost ?? 0) / 100).toFixed(2)}</div>
                <div className="text-xs text-slate-400">{Math.floor((s.duration ?? 0) / 60)} min</div>
              </div>
            </div>
          ))}
          {(!sessions || sessions.length === 0) && (
            <div className="glass-card p-8 text-center text-slate-500">
              <Clock className="mx-auto mb-3 text-slate-600" size={32} />
              <p>No session history yet.</p>
            </div>
          )}
        </div>
        <Pagination
          currentPage={page}
          totalItems={(sessions || []).length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </Layout>
  );
}
