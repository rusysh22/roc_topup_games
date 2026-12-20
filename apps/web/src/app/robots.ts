import type { MetadataRoute } from "next";

import { siteBaseUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const base = siteBaseUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/id/", "/en/"],
        disallow: [
          "/id/cms/",
          "/en/cms/",
          "/id/account/",
          "/en/account/",
          "/id/auth/",
          "/en/auth/",
          "/id/dev/",
          "/en/dev/",
          "/api/",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
