import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, Play, Square } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";

interface Shift {
  id: number;
  employee_id: number;
  clock_in: string;
  clock_out?: string;
  hours_worked: number;
  pay: number;
}

export default function ShiftsPage() {
  const qc = useQueryClient();
  const [employeeId, setEmployeeId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: shifts = [] } = useQuery<Shift[]>({
    queryKey: ["shifts"],
    queryFn: () => apiClient.get("/shifts").then((r) => r.data),
  });

  const clockIn = useMutation({
    mutationFn: () => apiClient.post("/clock-in", { employee_id: Number(employeeId) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shifts"] }); setEmployeeId(""); setError(null); },
    onError: (err: any) => { setError(err?.response?.data?.detail || "Clock in failed"); },
  });

  const clockOut = useMutation({
    mutationFn: () => apiClient.post("/clock-out", { employee_id: Number(employeeId) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["shifts"] }); setEmployeeId(""); setError(null); },
    onError: (err: any) => { setError(err?.response?.data?.detail || "Clock out failed"); },
  });

  const handleClockIn = () => {
    setError(null);
    if (!employeeId.trim() || Number.isNaN(Number(employeeId)) || Number(employeeId) <= 0) {
      setError("Please enter a valid employee ID");
      return;
    }
    clockIn.mutate();
  };

  const handleClockOut = () => {
    setError(null);
    if (!employeeId.trim() || Number.isNaN(Number(employeeId)) || Number(employeeId) <= 0) {
      setError("Please enter a valid employee ID");
      return;
    }
    clockOut.mutate();
  };

  const activeShifts = shifts.filter((s) => !s.clock_out);

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <Clock className="inline mr-2 text-cyan-400" size={24} />
              Shifts
            </h1>
            <p className="text-slate-400 text-sm mt-1">Track employee hours and clock-in/out</p>
          </div>
          <span className="text-xs text-slate-500">{activeShifts.length} active</span>
        </div>

        <div className="glass-card p-6 mb-8">
          <div className="flex items-center gap-4 flex-wrap">
            <input type="number" value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setError(null); }} placeholder="Employee ID" className="flex-1 max-w-xs p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition" />
            <button onClick={handleClockIn} disabled={clockIn.isPending} className="flex items-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white font-medium transition disabled:opacity-50"><Play size={16} />Clock In</button>
            <button onClick={handleClockOut} disabled={clockOut.isPending} className="flex items-center gap-2 px-5 py-3 bg-rose-500 hover:bg-rose-400 rounded-xl text-white font-medium transition disabled:opacity-50"><Square size={16} />Clock Out</button>
          </div>
          {error && <p className="text-rose-400 text-sm mt-3">{error}</p>}
        </div>

        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Active Shifts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {activeShifts.map((shift) => (
            <div key={shift.id} className="glass-card p-5 border-l-4 border-emerald-500">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white">Employee #{shift.employee_id}</h3>
                <span className="status-badge status-badge-free text-xs">Active</span>
              </div>
              <div className="text-sm text-slate-400">In: {new Date(shift.clock_in).toLocaleString()}</div>
            </div>
          ))}
          {activeShifts.length === 0 && <div className="glass-card p-8 text-center text-slate-500 col-span-full">No active shifts.</div>}
        </div>

        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Shift History</h2>
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10 text-left text-sm text-slate-400">
                  <th className="px-6 py-3 font-medium">Employee</th>
                  <th className="px-6 py-3 font-medium">Clock In</th>
                  <th className="px-6 py-3 font-medium">Clock Out</th>
                  <th className="px-6 py-3 font-medium">Hours</th>
                  <th className="px-6 py-3 font-medium">Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {shifts.map((shift) => (
                  <tr key={shift.id} className="hover:bg-white/[0.02] transition">
                    <td className="px-6 py-4 text-sm font-medium text-white">#{shift.employee_id}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">{new Date(shift.clock_in).toLocaleString()}</td>
                    <td className="px-6 py-4 text-sm text-slate-400">{shift.clock_out ? new Date(shift.clock_out).toLocaleString() : "—"}</td>
                    <td className="px-6 py-4 text-sm text-slate-300">{shift.hours_worked?.toFixed(2) || "—"}</td>
                    <td className="px-6 py-4 text-sm font-mono text-emerald-400">${(shift.pay / 100).toFixed(2)}</td>
                  </tr>
                ))}
                {shifts.length === 0 && <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500 text-sm">No shift history.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
