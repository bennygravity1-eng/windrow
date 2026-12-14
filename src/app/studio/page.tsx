import type { Metadata } from "next";
import { StudioShell } from "@/components/studio-shell";
import type { StudioStep } from "@/components/studio-shell";

export const metadata: Metadata = {
  title: "Design studio",
};

const validSteps: StudioStep[] = ["upload", "review", "design", "estimate"];

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const initialStep = validSteps.includes(step as StudioStep) ? (step as StudioStep) : "design";
  return <StudioShell initialStep={initialStep} />;
}
