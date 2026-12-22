// ARQUIVO DE CONFIGURAÇÃO DO NEXT.JS
//
// Propósito:
// Este arquivo configura o comportamento do framework Next.js. Ele permite personalizar
// funcionalidades como o sistema de build, roteamento, headers, e otimização de imagens.
//
// Responsabilidade:
// - Definir configurações globais para a aplicação Next.js.
// - Configurar padrões de imagens remotas para o componente <Image>.
// - Ignorar erros de build específicos (TypeScript, ESLint) se necessário.
// - Habilitar ou desabilitar funcionalidades experimentais.

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  async redirects() {
    return [
      { source: '/admin/operations', destination: '/admin/dashboard', permanent: false },
      { source: '/admin/calculator', destination: '/admin/products', permanent: false },
      { source: '/admin/products/margin-analysis', destination: '/admin/products', permanent: false },
      { source: '/admin/supplies/report', destination: '/admin/inventory', permanent: false },
      { source: '/admin/tenants', destination: '/admin/settings', permanent: false },
      { source: '/products', destination: '/admin/products', permanent: false },
      { source: '/produtos', destination: '/admin/products', permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
