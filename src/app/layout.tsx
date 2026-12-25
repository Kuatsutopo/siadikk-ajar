import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Newsreader } from "next/font/google";
import { AnimatedFavicon } from "@/components/AnimatedFavicon";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIADIKK Ajar — Generator Modul Ajar & RPP Deep Learning AI",
  description:
    "Susun Modul Ajar, Sampul F4, RPP Kurikulum Merdeka, LKPD, dan Asesmen HOTS secara otomatis berbasis Deep Learning (Mindful, Meaningful, Joyful) untuk seluruh jenjang.",
  keywords: [
    "SIADIKK Ajar",
    "generator modul ajar",
    "RPP Kurikulum Merdeka",
    "modul ajar AI",
    "LKPD",
    "asesmen HOTS",
    "deep learning pembelajaran",
    "sampul F4",
  ],
  authors: [{ name: "SI ADIKK" }],
  metadataBase: new URL("https://siadikk.com"),
  openGraph: {
    title: "SIADIKK Ajar — Generator Modul Ajar & RPP Deep Learning AI",
    description:
      "Susun Modul Ajar, Sampul F4, RPP Kurikulum Merdeka, LKPD, dan Asesmen HOTS secara otomatis berbasis Deep Learning untuk seluruh jenjang SD/MI, SMP/MTs, SMA/SMK/MA.",
    siteName: "SIADIKK Ajar",
    type: "website",
    locale: "id_ID",
    images: [{ url: "/logo-siadikk-ajar-dark.png", width: 1530, height: 423, alt: "SIADIKK Ajar" }],
  },
  icons: {
    icon: [{ url: "/favicon-siadikk.png", type: "image/png" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${newsreader.variable}`}>
      <body className="antialiased">
        <AnimatedFavicon logoSrc="/favicon-siadikk.png" />
        {children}
      </body>
    </html>
  );
}
