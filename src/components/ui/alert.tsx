import type { HTMLAttributes, ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error";

const ALERT_STYLES: Record<
  AlertVariant,
  { container: string; iconClass: string; titleClass: string }
> = {
  info: {
    container: "border-white/[0.10] bg-[#131816]/92 text-[#F1F5F2]",
    iconClass: "text-[#36E6A0]",
    titleClass: "text-[#F1F5F2]",
  },
  success: {
    container: "border-[#36E6A0]/35 bg-[#0A291C]/75 text-[#C9FFE6]",
    iconClass: "text-[#36E6A0]",
    titleClass: "text-[#C9FFE6]",
  },
  warning: {
    container: "border-[#F5B942]/38 bg-[#2B1F06]/75 text-[#FFE2A3]",
    iconClass: "text-[#F5B942]",
    titleClass: "text-[#FFE2A3]",
  },
  error: {
    container: "border-[#EF6464]/45 bg-[#311010]/80 text-[#FFDAD6]",
    iconClass: "text-[#EF6464]",
    titleClass: "text-[#FFDAD6]",
  },
};

const ALERT_ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
} as const;

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
  title?: string;
  action?: ReactNode;
}

export function Alert({
  variant = "info",
  title,
  action,
  className,
  children,
  ...props
}: AlertProps) {
  const styles = ALERT_STYLES[variant];
  const Icon = ALERT_ICONS[variant];
  const role = variant === "error" ? "alert" : "status";

  return (
    <div
      role={role}
      className={cn(
        "flex flex-col gap-3 rounded-[10px] border p-3.5 text-xs backdrop-blur-sm sm:flex-row sm:items-start sm:justify-between",
        styles.container,
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon
          className={cn("mt-0.5 h-4 w-4 shrink-0", styles.iconClass)}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          {title && (
            <p className={cn("font-semibold", styles.titleClass)}>{title}</p>
          )}
          <div className="min-w-0 leading-relaxed break-words">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
