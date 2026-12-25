import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Header } from "@/components/header";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-instrument-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "artistIQ", template: "%s | artistIQ" },
  description: "Teach an AI your style as a DNA. Every work drawn with it carries your name.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 pt-10 sm:px-8">{children}</main>
        <footer className="border-t border-line py-8 text-center text-xs text-faint">
          An artist&apos;s style is sacred. Every drawing carries its DNA, visibly and invisibly.
        </footer>
      </body>
    </html>
  );
}
