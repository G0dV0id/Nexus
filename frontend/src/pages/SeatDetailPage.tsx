import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../api/client";
import { useDashboardSocket } from "../ws/useDashboardSocket";
import CheckoutModal from "../components/CheckoutModal";
import type { Seat } from "../types/seat";
import type { Session } from "../types/session";

function fmt(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h}h ${m}m ${sec}s`;
}

type CmdStatus = { action: string; status: "idle" | "pending" | "success" | "error"; message: string } | null;

export default function SeatDetailPage() {
  const seatId = Number(useParams().id);
  const nav = useNavigate();
  const qc = useQueryClient();
  const { timers, commandResult } = useDashboardSocket();
  const [show, setShow] = useState(false);
  const [co, setCo] = useState<{ d: number; c: number; sid: number } | null>(null);
  const [cmdStatus, setCmdStatus] = useState<CmdStatus>(null);

  const { data: seats } = useQuery({
    queryKey: ["seats"],
    queryFn: () => apiClient.get("/seats").then((r) => r.data),
  });
  const seat = seats?.find((s: Seat) => s.id === seatId);

  const { data: sessions } = useQuery<Session[]>({
    queryKey: ["sess", seatId],
    queryFn: () => apiClient.get("/sessions", { params: { seat_id: seatId } }).then((r) => r.data),
    refetchInterval: seat?.status === "free" ? false : 3000,
  });
  const session = sessions?.find((s: Session) => s.status !== "completed");
  const el = session ? (timers[session.seat_id] ?? 0) : 0;

  const start = useMutation({ mutationFn: () => apiClient.post("/sessions", { seat_id: seatId }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); } });
  const pause = useMutation({ mutationFn: () => apiClient.post(`/sessions/${session?.id}/pause`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); } });
  const resume = useMutation({ mutationFn: () => apiClient.post(`/sessions/${session?.id}/resume`), onSuccess: () => { qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); } });
  const end = useMutation({
    mutationFn: () => apiClient.post(`/sessions/${session?.id}/checkout`),
    onSuccess: (res) => { setCo({ d: res.data.duration, c: res.data.cost, sid: session!.id }); setShow(true); qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); },
  });

  const sendCommand = useMutation({
    mutationFn: ({ action }: { action: string }) => apiClient.post(`/seats/${seatId}/command`, { action }),
    onMutate: (vars) => {
      setCmdStatus({ action: vars.action, status: "pending", message: "Sending..." });
    },
    onSuccess: (_res, vars) => {
      setCmdStatus({ action: vars.action, status: "success", message: `Command ${vars.action} queued` });
      // Clear success after 3s
      setTimeout(() => setCmdStatus((prev) => (prev?.action === vars.action ? null : prev)), 3000);
    },
    onError: (err: any, vars) => {
      setCmdStatus({ action: vars.action, status: "error", message: err?.response?.data?.detail || "Failed to send command" });
    },
  });

  if (!seat) return <div className="p-8 text-white">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <button onClick={() => nav("/dashboard")} className="mb-4 text-cyan-400 hover:underline">← Dashboard</button>
      <h1 className="text-2xl font-bold mb-2">{seat.name}</h1>
      <div className={`inline-block px-3 py-1 rounded mb-6 text-sm font-medium ${seat.status === "free" ? "bg-green-600" : seat.status === "paused" ? "bg-yellow-600" : "bg-red-600"}`}>{seat.status}</div>

      {session && <div className="text-4xl font-mono mb-6 text-cyan-300">{fmt(el)}</div>}

      {/* Session controls */}
      <div className="flex gap-3 mb-6">
        {seat.status === "free" && <button onClick={() => start.mutate()} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded font-medium disabled:opacity-50" disabled={start.isPending}>Start</button>}
        {seat.status === "occupied" && <>
          <button onClick={() => pause.mutate()} className="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 rounded font-medium disabled:opacity-50" disabled={pause.isPending}>Pause</button>
          <button onClick={() => end.mutate()} className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded font-medium disabled:opacity-50" disabled={end.isPending}>End</button>
        </>}
        {seat.status === "paused" && <>
          <button onClick={() => resume.mutate()} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded font-medium disabled:opacity-50" disabled={resume.isPending}>Resume</button>
          <button onClick={() => end.mutate()} className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded font-medium disabled:opacity-50" disabled={end.isPending}>End</button>
        </>}
      </div>

      {/* Remote PC Controls */}
      <div className="border-t border-slate-700 pt-6 mb-6">
        <h3 className="text-lg font-bold mb-3 text-slate-300">Remote PC</h3>
        <div className="flex gap-2 mb-2">
          <button onClick={() => sendCommand.mutate({ action: "lock" })} disabled={sendCommand.isPending} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded font-medium text-sm disabled:opacity-50">
            ️ Lock
          </button>
          <button onClick={() => sendCommand.mutate({ action: "unlock" })} disabled={sendCommand.isPending} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded font-medium text-sm disabled:opacity-50">
            Unlock
          </button>
          <button onClick={() => sendCommand.mutate({ action: "restart" })} disabled={sendCommand.isPending} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded font-medium text-sm disabled:opacity-50">
            ️ Restart
          </button>
        </div>
        {cmdStatus && (
          <div className={`text-sm mt-2 ${cmdStatus.status === "error" ? "text-red-400" : cmdStatus.status === "success" ? "text-green-400" : "text-yellow-400"}`}>
            {cmdStatus.message}
          </div>
        )}
        {commandResult && commandResult.seat_id === seatId && (
          <div className={`text-sm mt-1 ${commandResult.status === "success" ? "text-green-400" : "text-red-400"}`}>
            Agent: {commandResult.status}
          </div>
        )}
      </div>

      {co && <CheckoutModal open={show} duration={co.d} cost={co.c} sessionId={co.sid} onClose={() => { setShow(false); nav('/dashboard'); }} />}
    </div>
  );
}
