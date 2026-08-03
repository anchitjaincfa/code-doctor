import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Check" };

export default function CheckLayout({ children }: { children: ReactNode }) {
  return children;
}
