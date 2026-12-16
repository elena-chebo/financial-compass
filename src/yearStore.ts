import { supabase } from "./data";
import type { Budget, Purchase } from "./annualFinance";
export type SavedYear = {
  id: string;
  input: Budget;
  purchases: Purchase[];
  start_month: string;
  updated_at: string;
  is_educational: boolean;
  request_id: string;
  user_id?: string;
};
const key = "compass-annual-v1";
export async function listYears(): Promise<SavedYear[]> {
  if (!supabase) return JSON.parse(localStorage.getItem(key) || "[]");
  const { data, error } = await supabase
    .from("annual_plans")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data;
}
export async function storeYear(row: SavedYear) {
  if (!supabase) {
    const all = await listYears();
    localStorage.setItem(
      key,
      JSON.stringify([row, ...all.filter((s) => s.id !== row.id)]),
    );
    return;
  }
  const { error } = await supabase
    .from("annual_plans")
    .upsert(row, { onConflict: "id" })
    .select("id")
    .single();
  if (error) throw error;
}
