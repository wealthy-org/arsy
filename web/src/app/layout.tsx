import type { Metadata } from "next";
import { Instrument_Sans, Libre_Caslon_Display, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

const display = Libre_Caslon_Display({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const italic = Libre_Caslon_Text({ weight: "400", style: "italic", subsets: ["latin"], variable: "--font-italic" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "ARSY: one USDG deposit, routed across Stock Token pools",
  description: "ARSY is a yield vault being built on Robinhood Chain.",
  icons: { icon: "/mark.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${italic.variable} ${body.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
