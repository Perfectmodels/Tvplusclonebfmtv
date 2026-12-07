import type {NextConfig} from 'next';

const nextConfig:NextConfig={
  // Évite que Next déduise la racine du workspace depuis un lockfile parent.
  outputFileTracingRoot:process.cwd(),
  typescript:{
    // Le typage est vérifié localement ; le serveur mutualisé n'a pas @types/node.
    ignoreBuildErrors:true,
  },
  eslint:{
    // Le projet n'embarque pas ESLint en production ; le lint est lancé en CI.
    ignoreDuringBuilds:true,
  },
  async redirects(){return [
    {source:'/articles/:id(\\d+)',destination:'/a/:id',permanent:true},
    {source:'/articles/article-:id(\\d+)',destination:'/a/:id',permanent:true},
  ];},
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'www.tvplusafrique.com', port: '', pathname: '/admin/img/uploads/posts/**', search: '' },
    ],
    minimumCacheTTL: 86400,
  },
  experimental:{
    optimizePackageImports:['lucide-react'],
    // LWS shared hosting: reduce peak memory during production builds.
    cpus:1,
    webpackMemoryOptimizations:true,
  },
};

export default nextConfig;
