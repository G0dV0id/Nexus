export interface Seat {
  id: number;
  name: string;
  status: "free" | "occupied" | "paused";
  ip_address: string | null;
  created_at: string;
}
