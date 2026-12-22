"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import React from "react";

type ActiveLinkProps = {
  href: string;
  children: React.ReactNode;
};

export function ActiveLink({ href, children }: ActiveLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(href));

  return (
    <SidebarMenuButton
      asChild
      isActive={isActive}
      className={cn(
        "h-11 rounded-full px-4 text-sm font-medium transition-all duration-150 [&_svg]:h-[18px] [&_svg]:w-[18px]",
        isActive
          ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-pill hover:bg-sidebar-primary/95 hover:text-sidebar-primary-foreground [&_svg]:text-white"
          : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&_svg]:text-champagne"
      )}
    >
      <Link href={href}>{children}</Link>
    </SidebarMenuButton>
  );
}
