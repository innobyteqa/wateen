import type { Metadata } from "next";
import { Outfit, Urbanist, Cairo } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const urbanist = Urbanist({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const cairo = Cairo({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Wateen Restaurant ERP & Billing",
  description:
    "Restaurant ERP for Wateen — Menu Categories & Subcategories, POS Billing, Purchases & Bills, Expense Tracking, and Daily/Weekly/Monthly Profit & Loss Reports.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${outfit.variable} ${urbanist.variable} ${cairo.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[#101010] text-[#eaeaea] overflow-x-hidden selection:bg-[#faedcd] selection:text-[#1c1c1c]"
      >
        {children}
      </body>
    </html>
  );
}
