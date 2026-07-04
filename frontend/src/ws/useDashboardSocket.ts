import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

export type SeatTimer = { seat_id: number; elapsed: number };

export function useDashboardSocket() {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [timers, setTimers] = useState<Record<number, number>>({});
  const [commandResult, setCommandResult] = useState<any>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    function connect() {
      const ws = new WebSocket("ws://localhost:8000/ws");
      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        setTimeout(connect, 3000);
      };
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "tick" && msg.seat_id != null) {
            setTimers((p) => ({ ...p, [msg.seat_id]: msg.elapsed_seconds }));
          }
          if (msg.type === "seat_update") {
            qc.invalidateQueries({ queryKey: ["seats"] });
          }
          if (msg.type === "command_ack") {
            setCommandResult(msg);
            // Auto-clear after 5s
            setTimeout(() => setCommandResult(null), 5000);
          }
        } catch {}
      };
      wsRef.current = ws;
    }
    connect();
    return () => wsRef.current?.close();
  }, []);

  return { connected, timers, commandResult };
}
