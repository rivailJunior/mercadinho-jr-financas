import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppChrome, BottomNav, GreetingHeader } from "@/components";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mercado Amigo - Fechamento do Caixa",
  description:
    "Gestão financeira simplificada para seu mercadinho. Feche o caixa de forma rápida e tranquila.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="bg-[#f8ebe5]/80">
      <body
        className={`${plusJakartaSans.variable} font-[family-name:var(--font-plus-jakarta)]`}
      >
        <AppChrome>
          <GreetingHeader>
            <BottomNav />
          </GreetingHeader>
        </AppChrome>

        {children}
      </body>
    </html>
  );
}
