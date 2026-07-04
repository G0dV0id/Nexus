export interface Session {
  id: number;
  seat_id: number;
  customer_id: number | null;
  start_time: string;
  end_time: string | null;
  duration: number | null;
  cost: number | null;
  rate_applied: number | null;
  status: "active" | "paused" | "completed";
  paused_seconds_total: number;
}
