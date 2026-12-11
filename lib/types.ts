export type Role = "admin" | "student";
export type MealPeriod = "morning" | "afternoon" | "night";
export type Profile = { id: string; full_name: string; role: Role };
export type Dish = { id: string; name: string; description: string | null; price: number; image_url: string | null; is_available: boolean };
export type MealEntry = {
  id: string; student_id: string; dish_id: string; dish_name: string;
  dish_image_url: string | null; quantity: number; unit_price: number;
  total_price: number; meal_period: MealPeriod; status: "pending" | "verified" | "rejected";
  created_at: string; student?: { full_name: string };
};
export const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);
export const periodLabel = (p: MealPeriod) => ({ morning: "Morning", afternoon: "Afternoon", night: "Night" }[p]);
