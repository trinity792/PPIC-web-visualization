/** @type {import('next').NextConfig} */
const nextConfig = {
  // Retired document addresses that the site itself used to link to.
  async redirects() {
    return [
      { source: "/documents/browse", destination: "/documents", permanent: true },
      {
        source: "/documents/rhna-progress-report-topic-specification",
        destination: "/documents/rhna-progress-topic-guide",
        permanent: true,
      },
      {
        source: "/documents/zillow-affordability-topic-specification",
        destination: "/documents/zillow-affordability-topic-guide",
        permanent: true,
      },
    ];
  },
};
export default nextConfig;
