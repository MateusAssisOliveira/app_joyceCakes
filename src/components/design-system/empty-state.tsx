"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

type EmptyStateVariant = "orders" | "products" | "stock" | "finance" | "recipes";

const EMPTY_IMAGE_MAP: Record<EmptyStateVariant, { src: string; alt: string }> = {
  orders: { src: "/assets/illustrations/empty-orders.svg", alt: "Nenhum pedido" },
  products: { src: "/assets/illustrations/empty-products.svg", alt: "Nenhum produto" },
  stock: { src: "/assets/illustrations/empty-stock.svg", alt: "Estoque vazio" },
  finance: { src: "/assets/illustrations/empty-finance.svg", alt: "Sem movimentações" },
  recipes: { src: "/assets/illustrations/empty-recipes.svg", alt: "Nenhuma receita" },
};

type EmptyStateProps = {
  variant: EmptyStateVariant;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export function EmptyState({
  variant,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const image = EMPTY_IMAGE_MAP[variant];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#EBC7CD] bg-[#FFF8F5]/70 px-6 py-8 text-center",
        className
      )}
    >
      <Image
        src={image.src}
        alt={image.alt}
        width={112}
        height={78}
        className="mb-2 h-[68px] w-auto object-contain"
        unoptimized
      />
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
