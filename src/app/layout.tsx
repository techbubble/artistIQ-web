import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import Link from "next/link";
import { Header } from "@/components/header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://artist-iq.vercel.app";
const description = "Teach an AI your style as a DNA, private or public. New drawings made with it stay within what the artist would make, and always credit them.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "artistIQ - Discover your art DNA", template: "%s | artistIQ" },
  description,
  applicationName: "artistIQ",
  openGraph: { type: "website", siteName: "artistIQ", title: "artistIQ - Discover your art DNA", description, url: "/" },
  twitter: { card: "summary_large_image", title: "artistIQ - Discover your art DNA", description },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = (await cookies()).get("theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="en" data-theme={theme} className={`${sans.variable} ${mono.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header theme={theme} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-8 sm:px-8 sm:pt-10">{children}</main>
        <footer className="border-t border-line py-8 text-sm text-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
            <span>Discover your art DNA.</span>
            <nav className="flex gap-6">
              <Link href="/privacy" className="hover:text-fg">Privacy</Link>
              <Link href="/terms" className="hover:text-fg">Terms</Link>
            </nav>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
