import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon } from "./Icons.jsx";

const STYLES = {
  conflict: {
    wrap: "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]",
    icon: AlertCircleIcon,
    iconColor: "text-[#B91C1C]",
  },
  warning: {
    wrap: "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]",
    icon: AlertTriangleIcon,
    iconColor: "text-[#B45309]",
  },
  safe: {
    wrap: "border-[#E6E6E2] bg-[#F7F7F5] text-[#141416]",
    icon: CheckCircleIcon,
    iconColor: "text-[#15803D]",
  },
  info: {
    wrap: "border-[#E6E6E2] bg-[#F7F7F5] text-[#52525B]",
    icon: AlertCircleIcon,
    iconColor: "text-[#141416]",
  },
};

export function AlertStrip({ type = "info", title, children }) {
  const cfg = STYLES[type] || STYLES.info;
  const Icon = cfg.icon;

  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${cfg.wrap}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-relaxed opacity-90">{children}</div>}
      </div>
    </div>
  );
}
