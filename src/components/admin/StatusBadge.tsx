const COLORS: Record<string, string> = {
  // webinar
  draft: "bg-gray-100 text-gray-700",
  recruiting: "bg-green-100 text-green-800",
  closed: "bg-slate-200 text-slate-700",
  archived: "bg-gray-100 text-gray-400",
  // landing
  private: "bg-gray-100 text-gray-700",
  published: "bg-blue-100 text-blue-800",
  // sms
  pending: "bg-amber-100 text-amber-800",
  requested: "bg-sky-100 text-sky-800",
  delivered: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-700",
  unknown: "bg-purple-100 text-purple-800",
  cancelled: "bg-gray-100 text-gray-500",
  none: "bg-gray-50 text-gray-400",
  // application
  applied: "bg-green-50 text-green-700",
  deleted: "bg-gray-100 text-gray-400",
};

export function StatusBadge({ status, label }: { kind?: string; status: string; label?: string }) {
  return <span className={`badge ${COLORS[status] ?? "bg-gray-100 text-gray-700"}`}>{label ?? status}</span>;
}
