import type {NextConfig} from 'next';

const nextConfig:NextConfig={
  ...(process.env.TVPLUS_LWS_BUILD === '1' ? { output: 'standalone' as const } : {}),
  outputFileTracingRoot:process.cwd(),
  typescript:{
    ignoreBuildErrors:false,
  },
  eslint:{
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
    cpus:1,
    webpackMemoryOptimizations:true,
  },
};

export default nextConfig;
