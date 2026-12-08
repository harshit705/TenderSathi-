import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter, Syne, DM_Sans, Space_Mono, Instrument_Serif, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const syne = Syne({
  variable: "--font-syne",
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  weight: ["400", "700"],
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  variable: "--font-noto-devanagari",
  weight: ["400", "500", "600"],
  subsets: ["devanagari"],
});

export const metadata: Metadata = {
  title: "TenderSathi | Intelligent Tender Management Platform",
  description: "Enterprise-grade source-to-pay procurement workspace. Track central/state government tenders, review with AI checklists, and audit bid document vaults safely.",
  metadataBase: new URL("https://tendersathi.in"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "TenderSathi | Intelligent Tender Management Platform",
    description: "Enterprise-grade source-to-pay procurement workspace. Track central/state government tenders, review with AI checklists, and audit bid document vaults safely.",
    url: "https://tendersathi.in",
    siteName: "TenderSathi",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "TenderSathi - Intelligent Tender Management Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TenderSathi | Intelligent Tender Management Platform",
    description: "Enterprise-grade source-to-pay procurement workspace. Track central/state government tenders, review with AI checklists, and audit bid document vaults safely.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Structured Data (JSON-LD)
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://tendersathi.in/#website",
        "url": "https://tendersathi.in",
        "name": "TenderSathi",
        "description": "Intelligent Tender Management Platform",
      },
      {
        "@type": "Organization",
        "@id": "https://tendersathi.in/#organization",
        "name": "TenderSathi",
        "url": "https://tendersathi.in",
        "logo": "https://tendersathi.in/favicon.ico",
        "sameAs": [
          "https://twitter.com/tendersathi",
          "https://linkedin.com/company/tendersathi"
        ]
      },
      {
        "@type": "SoftwareApplication",
        "@id": "https://tendersathi.in/#software",
        "name": "TenderSathi",
        "url": "https://tendersathi.in",
        "applicationCategory": "BusinessApplication",
        "operatingSystem": "All",
        "offers": {
          "@type": "Offer",
          "price": "4999",
          "priceCurrency": "INR"
        }
      }
    ]
  };

  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistSans.variable} ${geistMono.variable} ${syne.variable} ${dmSans.variable} ${spaceMono.variable} ${instrumentSerif.variable} ${notoSansDevanagari.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
