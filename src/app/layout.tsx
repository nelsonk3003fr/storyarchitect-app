import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css"; // C'est cette ligne qui charge ton design !

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Story Architect AI",
  description: "Gérez vos romans avec l'IA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="dark">
      <body className={`${inter.className} bg-slate-900 text-slate-200`}>
        {children}
      </body>
    </html>
  );
}