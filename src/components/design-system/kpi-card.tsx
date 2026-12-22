"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type KpiTone = "rose" | "success" | "warning" | "lilac";

const TONE_STYLES: Record<
  KpiTone,
  {
    badgeBg: string;
    iconColor: string;
    waveStroke: string;
    waveFill: string;
    trendColor: string;
  }
> = {
  rose: {
    badgeBg: "bg-[#F8DDE0]",
    iconColor: "text-[#C83E60]",
    waveStroke: "#C83E60",
    waveFill: "url(#kpi-grad-rose)",
    trendColor: "text-[#C83E60]",
  },
  success: {
    badgeBg: "bg-[#D5EBDD]",
    iconColor: "text-[#2E8B57]",
    waveStroke: "#4CAF7D",
    waveFill: "url(#kpi-grad-success)",
    trendColor: "text-[#2E8B57]",
  },
  warning: {
    badgeBg: "bg-[#FFE2C2]",
    iconColor: "text-[#C97A24]",
    waveStroke: "#E09A42",
    waveFill: "url(#kpi-grad-warning)",
    trendColor: "text-[#B46917]",
  },
  lilac: {
    badgeBg: "bg-[#EFE6FA]",
    iconColor: "text-[#8A5DC2]",
    waveStroke: "#A77AD6",
    waveFill: "url(#kpi-grad-lilac)",
    trendColor: "text-[#7A4EB3]",
  },
};

const WAVE_PATHS: Record<KpiTone, { line: string; area: string }> = {
  rose: {
    line: "M0 32 C18 30, 26 12, 42 18 C58 24, 72 6, 92 14 C104 18, 112 8, 120 4",
    area: "M0 32 C18 30, 26 12, 42 18 C58 24, 72 6, 92 14 C104 18, 112 8, 120 4 L120 42 L0 42 Z",
  },
  success: {
    line: "M0 34 C22 30, 32 18, 52 22 C72 26, 86 10, 120 12",
    area: "M0 34 C22 30, 32 18, 52 22 C72 26, 86 10, 120 12 L120 42 L0 42 Z",
  },
  warning: {
    line: "M0 34 C16 32, 30 22, 48 16 C64 10, 80 20, 102 10 C110 6, 116 8, 120 6",
    area: "M0 34 C16 32, 30 22, 48 16 C64 10, 80 20, 102 10 C110 6, 116 8, 120 6 L120 42 L0 42 Z",
  },
  lilac: {
    line: "M0 32 C24 30, 38 14, 62 20 C84 26, 98 16, 120 12",
    area: "M0 32 C24 30, 38 14, 62 20 C84 26, 98 16, 120 12 L120 42 L0 42 Z",
  },
};

type KpiCardProps = {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  tone: KpiTone;
  href?: string;
  cornerIcon?: LucideIcon;
};

export function KpiCard({
  title,
  value,
  description,
  icon: Icon,
  tone,
  href,
  cornerIcon: CornerIcon,
}: KpiCardProps) {
  const style = TONE_STYLES[tone];
  const wave = WAVE_PATHS[tone];

  const card = (
    <div
      className={cn(
        "group relative flex min-h-[124px] items-center gap-3.5 overflow-hidden rounded-[18px] border border-border bg-card p-4 sm:p-5 shadow-sm transition-all duration-200",
        href && "hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-card"
      )}
    >
      {/* Decorative soft area wave */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 42"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 right-0 h-11 w-[46%] opacity-80"
      >
        <defs>
          <linearGradient id={`kpi-grad-${tone}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={style.waveStroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={style.waveStroke} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={wave.area} fill={style.waveFill} />
        <path
          d={wave.line}
          fill="none"
          stroke={style.waveStroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>

      {CornerIcon && (
        <span
          aria-hidden="true"
          className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-muted/80 text-foreground/75"
        >
          <CornerIcon className="h-3.5 w-3.5" />
        </span>
      )}

      <div
        className={cn(
          "relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
          style.badgeBg,
          style.iconColor
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      <div className="relative z-10 min-w-0 flex-1 pr-2">
        <p className="text-xs font-medium text-muted-foreground truncate">{title}</p>
        <p className="mt-0.5 text-2xl sm:text-[26px] font-bold leading-tight tracking-tight text-foreground tabular-nums truncate">
          {value}
        </p>
        <p className="mt-1 text-[11px] sm:text-xs text-muted-foreground truncate">
          {description}
        </p>
      </div>
    </div>
  );

  return href ? <Link href={href} className="block min-w-0">{card}</Link> : card;
}
