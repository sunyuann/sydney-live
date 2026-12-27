import { Suspense } from "react";
import { HomeClient } from "@/components/HomeClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LoadingScreen } from "@/components/loading/LoadingScreen";

export default function Home() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <main className="relative h-dvh w-full overflow-hidden bg-[var(--bg-deep)]">
            <LoadingScreen />
          </main>
        }
      >
        <HomeClient />
      </Suspense>
    </ErrorBoundary>
  );
}
