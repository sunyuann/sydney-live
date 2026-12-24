import { Suspense } from "react";
import { HomeClient } from "@/components/HomeClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function Home() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <main className="h-dvh w-full bg-[var(--bg-deep)]" aria-label="Loading" />
        }
      >
        <HomeClient />
      </Suspense>
    </ErrorBoundary>
  );
}
