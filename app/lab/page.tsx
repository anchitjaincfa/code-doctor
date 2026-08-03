import type { Metadata } from "next";
import { LabClient } from "./lab-client";

export const metadata: Metadata = {
  title: "Token Saver Lab | Code Doctor",
  description: "An isolated, deterministic capability-floor routing experiment.",
};

export default function LabPage() {
  return <LabClient />;
}
