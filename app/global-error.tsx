"use client";

// Last resort when the root layout itself fails: no providers or app CSS are available here.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeContent: "center", minHeight: "100dvh", gap: 16, textAlign: "center", background: "#F4F4F2", color: "#151515" }}>
        <p>Something went wrong. Please try again.</p>
        <button onClick={reset} style={{ minHeight: 48, padding: "0 24px", borderRadius: 10, border: 0, background: "#151515", color: "#F4F4F2", fontWeight: 700 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
