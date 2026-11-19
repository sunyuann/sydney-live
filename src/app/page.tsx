import { Suspense } from "react";
import { HomeClient } from "@/components/HomeClient";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="h-dvh w-full bg-[var(--bg-deep)]" aria-label="Loading" />
      }
    >
      <HomeClient />
    </Suspense>
  );
}
