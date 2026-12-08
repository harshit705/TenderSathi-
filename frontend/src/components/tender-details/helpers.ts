export function safeParseDate(d: any): Date | null {
  if (!d || d === "N/A" || d === "null") return null;
  const targetStr = typeof d === "string" && !d.includes("T") && /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00` : d;
  const parsed = new Date(targetStr);
  if (isNaN(parsed.getTime())) return null;
  return parsed;
}
export function daysRemaining(d: string) {
  try {
    const parsed = safeParseDate(d);
    if (!parsed) return 0;
    return Math.ceil((parsed.getTime() - Date.now()) / 86_400_000);
  }
  catch { return 0; }
}
export function fmt(d?: string | null) {
  const parsed = safeParseDate(d);
  if (!parsed) return "—";
  try {
    return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }
  catch { return d || "—"; }
}
export function safeDateStr(d: Date | null, fallback: string = "—") {
  if (!d || isNaN(d.getTime())) return fallback;
  try {
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return fallback;
  }
}
export function catClass(c: string) {
  return c === "Goods" ? "badge-goods" : c === "Services" ? "badge-services" : c === "Works" ? "badge-works" : "badge-others";
}
export function parsePdfs(raw?: string) {
  if (!raw || raw === "N/A") return [];
  return raw.split(";").map(s => s.trim()).filter(Boolean);
}
export function docLabel(url: string, i: number) {
  const u = url.toLowerCase();
  if (u.includes("nit") || u.includes("notice")) return { name: "NIT Document", type: "NIT", color: "text-blue-600 bg-blue-50 border-blue-100 dark:bg-blue-950/20 dark:border-blue-900/30" };
  if (u.includes("boq") || u.includes("quantity")) return { name: "Bill of Quantities", type: "BOQ", color: "text-emerald-600 bg-emerald-50 border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/30" };
  if (u.includes("corrig") || u.includes("addend")) return { name: "Corrigendum", type: "Corr.", color: "text-amber-600 bg-amber-50 border-amber-100 dark:bg-amber-950/20 dark:border-amber-900/30" };
  if (u.includes("tech")) return { name: "Technical Spec", type: "Tech", color: "text-purple-600 bg-purple-50 border-purple-100 dark:bg-purple-950/20 dark:border-purple-900/30" };
  const names = ["Tender Document", "Annexure", "Schedule", "Form", "BOQ Sheet"];
  return { name: `${names[i % names.length]} ${i + 1}`, type: "PDF", color: "text-slate-600 bg-slate-50 border-slate-200 dark:bg-slate-900/20 dark:border-slate-800" };
}
