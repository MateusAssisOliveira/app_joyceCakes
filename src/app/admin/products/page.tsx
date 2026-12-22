'use client';

import { Suspense } from 'react';
import { ProductsClient } from "./products-client";
import { Loader } from 'lucide-react';

export default function AdminProductsPage() {
  return (
    <div className="flex h-full w-full min-w-0 flex-col gap-4">
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center py-16">
            <Loader className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <ProductsClient />
      </Suspense>
    </div>
  );
}
