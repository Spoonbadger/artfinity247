"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/reportClientError";

/** When the root layout itself breaks. It replaces the whole page, so it can't use the site's styles or header. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportClientError(error); }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeContent: "center", gap: 12, padding: 24, background: "#fdfaf7", color: "#2e1219", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ margin: 0, fontSize: 32 }}>Something broke on our side.</h1>
        <p style={{ margin: 0 }}>Try again in a moment. Nothing you saved is lost.</p>
        <p style={{ margin: 0 }}>
          <button type="button" onClick={() => reset()} style={{ font: "inherit", fontWeight: 700, padding: "10px 20px", border: 0, borderRadius: 99, background: "#8b2a4b", color: "#fff", cursor: "pointer" }}>Try again</button>
        </p>
      </body>
    </html>
  );
}
