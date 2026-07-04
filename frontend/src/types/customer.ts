export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  total_hours: number;
  created_at: string;
}

export interface CustomerCreate {
  name: string;
  phone?: string;
}
