/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // A separate output lets us verify changes without replacing a running preview.
  ...(process.env.DECKSMITH_ISOLATED_BUILD==='1'?{distDir:'.next-test'}:{}),
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
        {key:'X-Frame-Options',value:'DENY'}
      ]
    }];
  }
};
export default nextConfig;
