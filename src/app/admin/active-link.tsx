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
        "h-10 rounded-lg px-3 text-sm font-medium transition-colors",
        isActive
          ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground shadow-xs"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      )}
    >
      <Link href={href}>{children}</Link>
    </SidebarMenuButton>
  );
}
