import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import apiClient from "../api/client";
import type { Session } from "../types/session";

export default function HistoryPage() {
  const nav = useNavigate();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data: sessions } = useQuery({
    queryKey: ["history", from, to],
    queryFn: () => {
      const params: Record<string, string> = { status: "completed" };
      if (from) params.from_date = from;
      if (to) params.to_date = to;
      return apiClient.get("/sessions", { params }).then((r) => r.data);
    },
  });

  const totalRevenue = sessions?.reduce((sum: number, s: Session) => sum + (s.cost ?? 0), 0) ?? 0;

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <button onClick={() => nav("/dashboard")} className="mb-4 text-cyan-400 hover:underline">← Dashboard</button>
      <h1 className="text-2xl font-bold mb-4">Session History</h1>
      <div className="flex gap-2 mb-4">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="p-2 rounded bg-slate-700" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="p-2 rounded bg-slate-700" />
      </div>
      <div className="bg-slate-800 p-4 rounded-lg mb-4 text-center">
        <div className="text-2xl font-bold text-green-400">${(totalRevenue / 100).toFixed(2)}</div>
        <div className="text-sm text-slate-400">Total Revenue</div>
      </div>
      <div className="space-y-2">
        {sessions?.map((s: Session) => (
          <div key={s.id} className="bg-slate-800 p-4 rounded-lg flex justify-between items-center">
            <div>
              <div className="font-bold">Seat {s.seat_id}</div>
              <div className="text-xs text-slate-400">{new Date(s.start_time).toLocaleDateString()}</div>
            </div>
            <div className="text-right">
              <div className="font-bold">${((s.cost ?? 0) / 100).toFixed(2)}</div>
              <div className="text-xs text-slate-400">{Math.floor((s.duration ?? 0) / 60)} min</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
