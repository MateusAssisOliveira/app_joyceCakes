"use client";

import React, { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  DollarSign,
  House,
  LayoutGrid,
  LogOut,
  NotebookPen,
  Package,
  ShoppingCart,
  User,
  Warehouse,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { ActiveLink } from "@/app/admin/active-link";
import DynamicHeader from "@/app/admin/dynamic-header";
import Loading from "@/app/admin/loading";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { cn } from "@/lib/utils";
import { useSupabase } from "@/supabase";

const primaryNav = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/admin/orders", label: "Vendas (PDV)", icon: ShoppingCart },
  { href: "/admin/cash-flow", label: "Financeiro", icon: DollarSign },
  { href: "/admin/inventory", label: "Estoque", icon: Warehouse },
  { href: "/admin/products", label: "Produtos", icon: Package },
  { href: "/admin/recipes", label: "Receitas", icon: NotebookPen },
];

const mobileNav = [
  { href: "/admin/dashboard", label: "Início", icon: LayoutGrid },
  { href: "/admin/orders", label: "Vendas", icon: ShoppingCart },
  { href: "/admin/cash-flow", label: "Caixa", icon: DollarSign },
  { href: "/admin/inventory", label: "Estoque", icon: Warehouse },
  { href: "/admin/products", label: "Produtos", icon: Package },
];

export default function AdminPanel({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isDashboard = pathname === "/admin/dashboard";
  const { user, client } = useSupabase();
  const router = useRouter();

  const handleSignOut = async () => {
    await client.auth.signOut();
    router.push("/");
  };

  return (
    <div className="min-h-screen-dynamic">
      <SidebarProvider>
        <div className="group/sidebar-wrapper flex min-h-screen-dynamic w-full">
          <Sidebar className="border-r border-[#D6A46C]/25 bg-charcoal">
            <SidebarHeader className="bg-charcoal px-4 pb-3 pt-6">
              <Link
                href="/admin/dashboard"
                className="flex flex-col items-center gap-1 text-center focus:outline-none"
              >
                <Image
                  src="/assets/brand/doce-caixa-symbol.svg"
                  alt="Doce Caixa"
                  width={56}
                  height={56}
                  className="h-14 w-14"
                  priority
                  unoptimized
                />
                <span className="font-headline text-[24px] font-semibold leading-none tracking-tight text-champagne">
                  Doce Caixa
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-[11px] tracking-[0.14em] text-[#FFF5EF]/75">
                  <span className="h-px w-4 bg-champagne/45" />
                  Confeitaria
                  <span className="h-px w-4 bg-champagne/45" />
                </span>
              </Link>
            </SidebarHeader>

            <SidebarContent className="bg-charcoal px-3 py-4">
              <SidebarMenu className="gap-1.5">
                {primaryNav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <ActiveLink href={item.href}>
                      <item.icon />
                      <span>{item.label}</span>
                    </ActiveLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarContent>

            <SidebarFooter className="relative overflow-hidden bg-charcoal px-3 pb-14 pt-3">
              <div className="mb-3 h-px w-full bg-[#D6A46C]/20" />
              <SidebarMenu className="relative z-10 gap-1">
                <SidebarMenuItem>
                  <InstallAppButton variant="sidebar" />
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <ActiveLink href="/admin/settings">
                    <Building2 />
                    <span>Empresa & Equipe</span>
                  </ActiveLink>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <Button
                    onClick={handleSignOut}
                    variant="ghost"
                    className="h-10 w-full justify-start rounded-full px-4 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&_svg]:text-champagne"
                  >
                    <LogOut className="h-[18px] w-[18px]" />
                    <span>Sair</span>
                  </Button>
                </SidebarMenuItem>
              </SidebarMenu>
              <Image
                src="/assets/decorations/sidebar-flourish.svg"
                alt=""
                width={240}
                height={90}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 w-full opacity-90"
                unoptimized
              />
            </SidebarFooter>
          </Sidebar>

          <SidebarInset className="bg-transparent">
            <header
              className={cn(
                "sticky top-0 z-30 flex min-h-16 md:h-[72px] pt-safe items-center justify-between gap-2 px-3 sm:px-6 md:px-8",
                isDashboard
                  ? "bg-background/75 backdrop-blur-md border-b border-border/40"
                  : "bg-background/85 backdrop-blur-md border-b border-border"
              )}
            >
              <div className="flex items-center gap-1.5 shrink-0">
                <SidebarTrigger className="md:hidden text-foreground" />
                {!isDashboard && (
                  <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                    <Link href="/admin/dashboard" aria-label="Voltar ao Dashboard">
                      <House className="h-4 w-4 text-foreground" />
                    </Link>
                  </Button>
                )}
              </div>

              <div className="flex-1 min-w-0 flex justify-center md:justify-start md:pl-1">
                {!isDashboard ? (
                  <DynamicHeader />
                ) : (
                  <span className="font-headline text-base font-semibold text-foreground md:hidden">
                    Doce Caixa
                  </span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 shrink-0">
                <InstallAppButton variant="header" />
                <Avatar className="h-10 w-10 border-2 border-champagne/40 bg-charcoal text-[#FFF5EF] shadow-sm">
                  <AvatarFallback className="bg-charcoal text-[#FFF5EF] text-sm font-semibold">
                    {user?.email ? (
                      user.email.charAt(0).toUpperCase()
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </AvatarFallback>
                </Avatar>
              </div>
            </header>

            <div className="flex min-w-0 w-full flex-1 flex-col page-reveal">
              <div className="flex w-full min-w-0 flex-1 p-3 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-5 md:p-6 md:pb-8 lg:px-8 lg:py-6">
                <Suspense fallback={<Loading />}>{children}</Suspense>
              </div>
            </div>

            <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 pb-safe backdrop-blur-md md:hidden">
              <div className="grid grid-cols-5 gap-0.5 px-1.5 py-1.5">
                {mobileNav.map((item) => {
                  const isActive =
                    item.href === "/admin/dashboard"
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "tap-target flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors",
                        isActive
                          ? "bg-secondary text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <item.icon className={cn("h-4 w-4", isActive && "text-primary")} />
                      <span className="truncate max-w-full">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </nav>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </div>
  );
}
