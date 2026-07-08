/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    localPatterns: [
      {
        pathname: "/images/**"
      },
      {
        pathname: "/api/media/**"
      },
      {
        pathname: "/brand/**"
      }
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      },
      {
        protocol: "https",
        hostname: "design.useaifor.me"
      }
    ]
  }
};

export default nextConfig;
