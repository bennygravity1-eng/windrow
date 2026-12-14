"use client";

import dynamic from "next/dynamic";
import type { HouseCanvasProps } from "@/components/house-canvas";

const HouseCanvas = dynamic(() => import("@/components/house-canvas"), {
  ssr: false,
  loading: () => <div className="canvas-status">Loading the interactive model…</div>,
});

export function HousePreview(props: HouseCanvasProps) {
  return <HouseCanvas {...props} />;
}
