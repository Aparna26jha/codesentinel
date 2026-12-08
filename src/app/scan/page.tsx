import type { Metadata } from "next";
import { Scanner } from "@/components/scanner";

export const metadata: Metadata = { title: "Scanner" };

export default function ScanPage() {
  return <Scanner />;
}
