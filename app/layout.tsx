import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Code Doctor",
  description: "A scoped, proof-carrying look at what a public software surface reveals.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
