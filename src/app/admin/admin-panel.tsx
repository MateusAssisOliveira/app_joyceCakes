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
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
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
          <Sidebar className="border-r border-sidebar-border/70">
            <SidebarHeader className="border-b border-sidebar-border/60 bg-sidebar/95">
              <div className="flex items-center gap-3 p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-sidebar-accent">
                  <CakeSlice className="h-6 w-6 text-primary" />
                </div>
                <div className="flex flex-col">
                  <span className="font-headline text-xl font-bold text-sidebar-foreground">
                    Doce Caixa
                  </span>
                  <span className="text-xs text-sidebar-foreground/75">
                    Gestão para Confeitaria
                  </span>
                </div>
              </div>
            </SidebarHeader>
            <SidebarContent className="bg-sidebar/95 px-2">
              <div className="px-3 pt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-sidebar-foreground/55">
                Menu principal
              </div>
              <SidebarMenu>
                {primaryNav.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <ActiveLink href={item.href}>
                      <item.icon />
                      {item.label}
                    </ActiveLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarContent>
            <SidebarFooter className="border-t border-sidebar-border/60 bg-sidebar/95 px-2 pb-4 pt-2">
              <SidebarMenu>
                <SidebarMenuItem>
                  <InstallAppButton variant="sidebar" />
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <ActiveLink href="/admin/settings">
                    <Building2 />
                    Empresa & Equipe
                  </ActiveLink>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <Button
                    onClick={handleSignOut}
                    variant="ghost"
                    className="w-full justify-start rounded-xl text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <LogOut />
                    Sair do Painel
                  </Button>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="bg-transparent">
            <header className="sticky top-0 z-30 flex min-h-16 md:h-20 pt-safe items-center justify-between gap-2 border-b border-border/60 bg-background/80 px-3 backdrop-blur-xl sm:px-6 md:px-8">
              <div className="flex items-center gap-1.5 shrink-0">
                <SidebarTrigger className="md:hidden" />
                {pathname !== "/admin/dashboard" && (
                  <Button variant="ghost" size="icon" className="h-9 w-9" asChild>
                    <Link href="/admin/dashboard">
                      <House className="h-5 w-5" />
                    </Link>
                  </Button>
                )}
              </div>
              <div className="flex-1 min-w-0 flex justify-center">
                <DynamicHeader />
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0">
                <InstallAppButton variant="header" />
                <Avatar className="h-9 w-9 sm:h-10 sm:w-10 border-2 border-primary/50 shadow-lg shadow-primary/20">
                  <AvatarFallback className="bg-muted text-foreground font-bold">
                    {user?.email ? user.email.charAt(0).toUpperCase() : <User />}
                  </AvatarFallback>
                </Avatar>
              </div>
            </header>
            <main className="flex flex-1 flex-col page-reveal">
              <div className="mx-auto flex w-full max-w-[1400px] min-w-0 flex-1 p-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:p-6 md:p-8 md:pb-8">
                <Suspense fallback={<Loading />}>{children}</Suspense>
              </div>
            </main>
            <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/60 bg-background/95 pb-safe backdrop-blur-xl md:hidden">
              <div className="grid grid-cols-5 gap-1 px-1 py-2">
                {mobileNav.map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  return (
                    <Button
                      key={item.href}
                      asChild
                      variant={isActive ? "default" : "ghost"}
                      size="sm"
                      className="tap-target h-14 flex-col gap-1 rounded-xl px-1 text-[10px] sm:text-[11px]"
                    >
                      <Link href={item.href}>
                        <item.icon className="h-4 w-4" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </Button>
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
