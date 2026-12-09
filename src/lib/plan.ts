export type CompanyPlan = "free" | "pro" | "premium";

export function isFeatured(plan: CompanyPlan | null | undefined, featuredUntil?: string | null) {
  if (!plan || plan === "free") return false;
  if (!featuredUntil) return true;
  return new Date(featuredUntil).getTime() > Date.now();
}
