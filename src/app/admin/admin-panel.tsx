"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CakeSlice,
  DollarSign,
  House,
  LayoutDashboard,
  LogOut,
  NotebookPen,
  Package,
  Terminal,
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
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Vendas (PDV)", icon: Terminal },
  { href: "/admin/cash-flow", label: "Financeiro", icon: DollarSign },
  { href: "/admin/inventory", label: "Estoque", icon: Warehouse },
  { href: "/admin/products", label: "Produtos", icon: Package },
  { href: "/admin/recipes", label: "Receitas", icon: NotebookPen },
];

const mobileNav = [
  { href: "/admin/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Vendas", icon: Terminal },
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
          <Sidebar className="border-r border-sidebar-border">
            <SidebarHeader className="border-b border-sidebar-border bg-sidebar">
              <div className="flex items-center gap-3 px-4 py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
                  <CakeSlice className="h-5 w-5" />
                </div>
                <div className="flex flex-col leading-tight">
                  <span className="font-headline text-lg font-semibold text-sidebar-foreground">
                    Doce Caixa
                  </span>
                  <span className="text-[11px] text-sidebar-foreground/60">
                    Gestão para Confeitaria
                  </span>
                </div>
              </div>
            </SidebarHeader>
            <SidebarContent className="bg-sidebar px-3 py-4">
              <SidebarMenu className="gap-1">
                {primaryNav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <ActiveLink href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </ActiveLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarContent>
            <SidebarFooter className="border-t border-sidebar-border bg-sidebar px-3 pb-4 pt-3">
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <InstallAppButton variant="sidebar" />
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <ActiveLink href="/admin/settings">
                    <Building2 className="h-4 w-4" />
                    <span>Empresa & Equipe</span>
                  </ActiveLink>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <Button
                    onClick={handleSignOut}
                    variant="ghost"
                    className="h-10 w-full justify-start rounded-lg px-3 text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sair</span>
                  </Button>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="bg-transparent">
            <header className="sticky top-0 z-30 flex min-h-16 md:h-[72px] pt-safe items-center justify-between gap-2 border-b border-border bg-card/85 px-3 backdrop-blur-md sm:px-6 md:px-8">
              <div className="flex items-center gap-1.5 shrink-0">
                <SidebarTrigger className="md:hidden" />
                {pathname !== "/admin/dashboard" && (
                  <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                    <Link href="/admin/dashboard" aria-label="Voltar ao Dashboard">
                      <House className="h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
              <div className="flex-1 min-w-0 flex justify-center">
                <DynamicHeader />
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0">
                <InstallAppButton variant="header" />
                <Avatar className="h-9 w-9 border border-primary/25 bg-secondary text-secondary-foreground">
                  <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-semibold">
                    {user?.email ? user.email.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>
              </div>
            </header>
            <main className="flex flex-1 flex-col page-reveal">
              <div className="mx-auto flex w-full max-w-[1400px] min-w-0 flex-1 p-3 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-6 md:p-8 md:pb-8">
                <Suspense fallback={<Loading />}>{children}</Suspense>
              </div>
            </main>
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
                          ? "bg-secondary text-secondary-foreground"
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
