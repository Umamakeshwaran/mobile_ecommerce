"use client";

/** Shown when even the page frame can't load, for example while the database is offline. It can't use the shop's styles or settings. */
export default function GlobalError() {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 16, padding: 24, fontFamily: "system-ui, sans-serif", color: "#16181d", background: "#fff" }}>
        <title>We’ll be right back</title>
        <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.1 }}>We’ll be right back</h1>
        <p style={{ margin: 0, maxWidth: "36ch", fontSize: 18, lineHeight: 1.5 }}>The shop is having a short technical problem. Your cart is safe. Try again in a few minutes.</p>
        <button type="button" onClick={() => location.reload()} style={{ justifySelf: "start", minHeight: 48, padding: "0 24px", border: 0, borderRadius: 999, font: "600 16px system-ui, sans-serif", color: "#fff", background: "#16181d", cursor: "pointer" }}>Try again</button>
      </body>
    </html>
  );
}
