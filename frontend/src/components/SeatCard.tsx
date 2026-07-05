import { useNavigate } from "react-router-dom";
import type { Seat } from "../types/seat";

interface SeatCardProps {
  seat: Seat;
  timer?: number;
}

function fmtTimer(s: number): string {
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

export default function SeatCard({ seat, timer }: SeatCardProps) {
  const nav = useNavigate();

  const statusColors: Record<string, string> = {
    free: "bg-emerald-500 border-emerald-400",
    occupied: "bg-rose-500 border-rose-400",
    paused: "bg-amber-400 border-amber-300",
  };

  return (
    <div
      onClick={() => nav(`/seats/${seat.id}`)}
      className={`p-4 rounded-lg border-2 text-center shadow-lg transition hover:scale-105 cursor-pointer ${statusColors[seat.status]}`}
    >
      <h3 className="font-bold text-white text-lg">{seat.name}</h3>
      <span className="text-sm text-white/80 capitalize">{seat.status}</span>
      {timer != null && timer > 0 && (seat.status === "occupied" || seat.status === "paused") && (
        <div className="text-xs text-white/80 mt-1 font-mono">{fmtTimer(timer)}</div>
      )}
    </div>
  );
}
