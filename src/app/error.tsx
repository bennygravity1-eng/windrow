"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="route-status">
      <span className="eyebrow">Something stopped</span>
      <h1>Your work is still here.</h1>
      <p>A screen could not load. You can try again without losing your saved project.</p>
      <div className="route-status__actions">
        <button type="button" className="button button--primary" onClick={reset}>Try this screen again</button>
        <Link href="/" className="button button--text">Return home</Link>
      </div>
    </main>
  );
}
