import type { Metadata } from "next";
import { IBM_Plex_Mono, Outfit } from "next/font/google";
import { Shell } from "@/components/shell";
import { AUTHOR } from "@/lib/constants";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex",
});

export const metadata: Metadata = {
  title: {
    default: "CodeSentinel",
    template: "%s · CodeSentinel",
  },
  description:
    "Static malicious-code detection by Maahi Ramteke (1ST24CY015). Files are hashed, scored, and explained. Nothing is executed.",
  authors: [{ name: AUTHOR.name }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${plex.variable} h-full antialiased`}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
