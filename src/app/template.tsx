"use client";

// Re-mounts on every route change so each page enters with a subtle fade-up.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="fade-up">{children}</div>;
}
