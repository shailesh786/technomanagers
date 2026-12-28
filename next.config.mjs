// Product analytics (PostHog) is proxied through our own domain so ad blockers
// don't drop it: the browser talks to /ingest/*, Vercel forwards it. The
// region must match the PostHog project (NEXT_PUBLIC_POSTHOG_REGION=eu for EU).
const POSTHOG_REGION = process.env.NEXT_PUBLIC_POSTHOG_REGION === 'eu' ? 'eu' : 'us';

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      { source: '/ingest/static/:path*', destination: `https://${POSTHOG_REGION}-assets.i.posthog.com/static/:path*` },
      { source: '/ingest/array/:path*', destination: `https://${POSTHOG_REGION}-assets.i.posthog.com/array/:path*` },
      { source: '/ingest/:path*', destination: `https://${POSTHOG_REGION}.i.posthog.com/:path*` },
    ];
  },
  async redirects() {
    return [
      // "AI PM Interview" was merged into "Artificial Intelligence" (Dec 2026):
      // it held 2 questions while the same topic's other 28 sat under AI.
      {
        source: '/questions/category/ai-pm-interview',
        destination: '/questions/category/artificial-intelligence',
        permanent: true,
      },
    ];
  },
  // PostHog's API uses trailing slashes (/e/, /flags/); don't redirect them away.
  skipTrailingSlashRedirect: true,

  images: {
    // Match Tailwind's default breakpoints so Next.js serves the right srcset size
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        // Google profile pictures used by OAuth avatars
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        // Google icon SVG used on Sign-in buttons
        protocol: 'https',
        hostname: 'www.gstatic.com',
      },
      {
        // Cloudinary CDN — cohort page hero, review screenshots, video thumbnails
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        // YouTube poster frames for cohort video testimonials. The wall renders
        // these instead of embedding a player, so no youtube.com JS loads until
        // a visitor actually clicks a card (see lib/youtube.ts).
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/vi/**',
      },
    ],
  },

  compress: true,

  typescript: {
    ignoreBuildErrors: false,
  },

  eslint: {
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
