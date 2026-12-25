import type { Metadata, Viewport } from "next";
import { Inter, STIX_Two_Text } from "next/font/google";
import "./globals.css";

const serif = STIX_Two_Text({ subsets: ["latin"], weight: "400", display: "block", variable: "--font-serif" });
const sans = Inter({ subsets: ["latin"], display: "block", variable: "--font-sans" });

export const metadata: Metadata = {
  metadataBase: new URL("https://grainlabs.dev"),
  title: "grainlabs",
  description: "Grain Labs",
};
export const viewport: Viewport = { themeColor: "#F6F5F1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
