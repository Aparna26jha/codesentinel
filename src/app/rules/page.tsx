import type { Metadata } from "next";
import { RulesView } from "@/components/rules-view";

export const metadata: Metadata = { title: "Rule catalog" };

export default function RulesPage() {
  return <RulesView />;
}
