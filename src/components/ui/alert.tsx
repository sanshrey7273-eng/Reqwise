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
    container: "border-[#415A77]/50 bg-[#1B263B]/90 text-[#F4F1DE]",
    iconClass: "text-[#D4C4A8]",
    titleClass: "text-[#F4F1DE]",
  },
  success: {
    container: "border-[#778D7A]/48 bg-[#162829]/88 text-[#E3ECE4]",
    iconClass: "text-[#9DB3A0]",
    titleClass: "text-[#E3ECE4]",
  },
  warning: {
    container: "border-[#D4C4A8]/45 bg-[#282520]/88 text-[#F4ECD8]",
    iconClass: "text-[#D4B483]",
    titleClass: "text-[#F4ECD8]",
  },
  error: {
    container: "border-[#C97B7B]/48 bg-[#2A1C24]/90 text-[#F6DDDD]",
    iconClass: "text-[#C97B7B]",
    titleClass: "text-[#F6DDDD]",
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
