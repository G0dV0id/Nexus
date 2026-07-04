import { useNavigate } from "react-router-dom";
import type { Seat } from "../types/seat";

interface SeatCardProps {
  seat: Seat;
  timer?: number;
}

export default function SeatCard({ seat, timer }: SeatCardProps) {
  const nav = useNavigate();

  const statusColors: Record<string, string> = {
    free: "bg-green-500 border-green-400",
    occupied: "bg-red-500 border-red-400",
    paused: "bg-yellow-400 border-yellow-300",
  };

  return (
    <div
      onClick={() => nav(`/seats/${seat.id}`)}
      className={`p-4 rounded-lg border-2 text-center shadow-lg transition hover:scale-105 cursor-pointer ${statusColors[seat.status]}`}
    >
      <h3 className="font-bold text-white text-lg">{seat.name}</h3>
      <span className="text-sm text-white/80 capitalize">{seat.status}</span>
      {timer != null && (seat.status === "occupied" || seat.status === "paused") && (
        <div className="text-xs text-white/80 mt-1 font-mono">{Math.floor(timer / 60)}m {timer % 60}s</div>
      )}
    </div>
  );
}
