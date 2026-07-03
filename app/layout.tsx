import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE = "https://ephphata.site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Ephphata – Free AI SWOT Analysis & Business Planning Tool",
    template: "%s | Ephphata",
  },
  description:
    "Ephphata is a free AI-powered SWOT analysis and strategic planning assistant made for Zimbabwean businesses, SMEs and projects. Speak or type in English, Shona or isiNdebele and get practical, actionable recommendations in minutes.",
  keywords: [
    "SWOT analysis",
    "AI business planner",
    "strategic planning Zimbabwe",
    "free SWOT tool",
    "business plan Zimbabwe",
    "SME planning tool",
    "Ephphata",
    "AI assistant Zimbabwe",
    "Shona AI",
    "small business strategy",
  ],
  alternates: { canonical: SITE },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Ephphata",
    title: "Ephphata – Free AI SWOT Analysis & Business Planning Tool",
    description:
      "Free AI strategic planner for Zimbabwean businesses. Answer a few questions by voice or text and get a practical SWOT-based action plan.",
    locale: "en_ZW",
  },
  twitter: {
    card: "summary",
    title: "Ephphata – Free AI SWOT Analysis & Business Planning Tool",
    description:
      "Free AI strategic planner for Zimbabwean businesses. Speak or type in English, Shona or isiNdebele.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  },
  category: "business",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0A3D2A",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Ephphata",
  url: SITE,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description:
    "Free AI-powered SWOT analysis and strategic planning assistant for Zimbabwean businesses and projects. Voice and text input in English, Shona and isiNdebele.",
  inLanguage: ["en", "sn", "nd"],
  audience: { "@type": "Audience", geographicArea: { "@type": "Country", name: "Zimbabwe" } },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
