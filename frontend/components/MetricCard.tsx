import type { LucideIcon } from "lucide-react";

const tones = {
  moss: "bg-mint text-moss",
  coral: "bg-[#f8ded7] text-coral",
  gold: "bg-[#faebcf] text-[#9a6420]",
  sky: "bg-[#dcecf4] text-[#39728d]"
};

export function MetricCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = "moss"
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  tone?: keyof typeof tones;
}) {
  return (
    <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-500">{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-md ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold text-ink">{value}</p>
      {hint && <p className="mt-2 text-xs leading-5 text-stone-500">{hint}</p>}
    </div>
  );
}
