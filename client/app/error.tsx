// Catches unexpected client-side runtime errors and renders a safe recovery fallback UI.
// Prevents a single component failure from blanking the entire application screen.
"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="routeLoading">
      <div style={{ textAlign: "center", padding: "24px" }}>
        <h1>Something went wrong</h1>
        <p>An unexpected error occurred while rendering this page.</p>
        <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "16px" }}>
          <button type="button" onClick={() => reset()}>
            Try again
          </button>
          <a href="/">Return to GATHR</a>
        </div>
      </div>
    </main>
  );
}
