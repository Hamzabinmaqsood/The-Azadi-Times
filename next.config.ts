import type { NextConfig } from 'next'

/**
 * WP_URL = where WordPress actually runs (admin + REST API + uploads).
 *   Staging:    https://azaditimes.com        (current live WordPress)
 *   Production: https://cms.azaditimes.com    (after the domain switch)
 */
const WP_URL = (process.env.WP_URL || 'https://azaditimes.com').replace(/\/$/, '')
const wpHost = new URL(WP_URL)

const isLocalWp = ['localhost', '127.0.0.1'].includes(wpHost.hostname)

const nextConfig: NextConfig = {
  // WordPress permalinks end with "/" — keep identical URLs so no backlink ever redirects twice.
  trailingSlash: true,
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,

  experimental: {
    // Inline the (small) stylesheet into <head>: removes a render-blocking request → faster FCP/LCP.
    inlineCss: false,
  },

  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [400, 640, 828, 1080, 1280],
    imageSizes: [160, 320],
    qualities: [60, 75],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days — news photos rarely change
    remotePatterns: [
      { protocol: wpHost.protocol.replace(':', '') as 'http' | 'https', hostname: wpHost.hostname, port: wpHost.port, pathname: '/**' },
      { protocol: 'https', hostname: 'azaditimes.com', pathname: '/**' },
      { protocol: 'https', hostname: 'www.azaditimes.com', pathname: '/**' },
      { protocol: 'https', hostname: 'cms.azaditimes.com', pathname: '/**' },
      { protocol: 'https', hostname: 'i0.wp.com', pathname: '/**' },
      { protocol: 'https', hostname: 'secure.gravatar.com', pathname: '/**' },
    ],
    dangerouslyAllowLocalIP: isLocalWp, // only true for local mock testing
  },

  async rewrites() {
    return {
      beforeFiles: [
        // Old image URLs (in articles, Google Images, backlinks) keep working.
        { source: '/wp-content/:path*', destination: `${WP_URL}/wp-content/:path*` },
        { source: '/wp-includes/:path*', destination: `${WP_URL}/wp-includes/:path*` },
        { source: '/urdu/wp-content/:path*', destination: `${WP_URL}/urdu/wp-content/:path*` },
        { source: '/urdu/wp-includes/:path*', destination: `${WP_URL}/urdu/wp-includes/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    }
  },

  async redirects() {
    return [
      { source: '/urdu/wp-admin', destination: `${WP_URL}/urdu/wp-admin/`, permanent: false },
      { source: '/urdu/wp-admin/:path*', destination: `${WP_URL}/urdu/wp-admin/:path*`, permanent: false },
      { source: '/urdu/wp-login.php', destination: `${WP_URL}/urdu/wp-login.php`, permanent: false },
      { source: '/wp-admin', destination: `${WP_URL}/wp-admin/`, permanent: false },
      { source: '/wp-admin/:path*', destination: `${WP_URL}/wp-admin/:path*`, permanent: false },
      { source: '/wp-login.php', destination: `${WP_URL}/wp-login.php`, permanent: false },
      { source: '/topic', destination: '/topics/', permanent: true },
      { source: '/tag', destination: '/topics/', permanent: true },
      { source: '/author', destination: '/topics/', permanent: false },
      // Old footer links that pointed at non-canonical slugs
      { source: '/contact', destination: '/contact-us/', permanent: true },
    ]
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
}

export default nextConfig
