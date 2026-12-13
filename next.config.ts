import type { NextConfig } from "next";
import { networkInterfaces } from "os";

function lanAddress(): string | null {
  const home: string[] = [];
  const other: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      const address = entry.address;
      if (address.startsWith("192.168.") || address.startsWith("10.")) home.push(address);
      else other.push(address);
    }
  }
  return home[0] ?? other[0] ?? null;
}

// Local dev only. 127.0.0.1:8000 belongs to another Laravel app, and the POS
// listens on every interface, so the browser must call this machine's current
// network address. Production builds keep NEXT_PUBLIC_API_URL from .env.production.
const lan = process.env.NODE_ENV === "production" ? null : lanAddress();
if (process.env.NODE_ENV !== "production") {
  process.env.NEXT_PUBLIC_API_URL = lan ? `http://${lan}:8000/api` : "http://127.0.0.1:8000/api";
}

const nextConfig: NextConfig = {
  allowedDevOrigins: lan ? [lan] : [],
};

export default nextConfig;
