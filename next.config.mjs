/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Metadados (title, description, canonical, OG) sempre no <head> do HTML inicial, para qualquer agente.
  htmlLimitedBots: /.*/,
  reactStrictMode: true,
  output: 'standalone',
  serverExternalPackages: ['sharp', 'nodemailer'],
  images: {
    formats: ['image/avif', 'image/webp'],
    localPatterns: [{ pathname: '/media/**' }, { pathname: '/acervo/**' }, { pathname: '/brand/**' }, { pathname: '/src/uploads/**' }],
    deviceSizes: [360, 640, 768, 1024, 1280, 1440, 1920],
    minimumCacheTTL: 2592000,
  },
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
  },
  // O site mantém os endereços do site anterior (indexados no Google). As rotas criadas na versão 2027
  // (nunca publicadas em grifo.agency) redirecionam para eles.
  async redirects() {
    return [
      { source: '/insights', destination: '/blog', permanent: true },
      { source: '/insights/:slug*', destination: '/blog/:slug*', permanent: true },
      { source: '/projetos', destination: '/portfolio', permanent: true },
      { source: '/projetos/:slug*', destination: '/portfolio/:slug*', permanent: true },
      { source: '/sobre', destination: '/quem-somos', permanent: true },
      { source: '/solucoes', destination: '/servicos', permanent: true },
      { source: '/solucoes/:slug*', destination: '/servicos/:slug*', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/acervo/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }] },
      { source: '/video/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
      { source: '/brand/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
    ];
  },
};
export default nextConfig;
