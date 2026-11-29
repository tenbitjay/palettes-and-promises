import { NextResponse, type NextRequest } from "next/server";

/**
 * Enquiry endpoint: server-side validation, rate limiting and Turnstile verification.
 * Secrets come from environment variables only (see .env.example).
 *
 * NOTE: the rate limiter below is in-memory, which is fine for a single instance / dev.
 * In production on serverless/edge, back it with Cloudflare WAF rate-limiting rules
 * or a shared store (e.g. Upstash Redis / Cloudflare KV).
 */

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function verifyTurnstile(token: string, ip: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") return false; // never skip in prod
    return true; // local dev without keys
  }
  const body = new URLSearchParams({ secret, response: token, remoteip: ip });
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { success?: boolean };
  return json.success === true;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many enquiries — please try again in a few minutes." }, { status: 429 });
  }
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ error: "Unsupported request." }, { status: 415 });
  }

  let raw: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 10_000) return NextResponse.json({ error: "Request too large." }, { status: 413 });
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: pretend success so bots learn nothing.
  if (str(raw.website, 200)) return NextResponse.json({ ok: true });

  const enquiry = {
    name: str(raw.name, 120),
    email: str(raw.email, 200),
    phone: str(raw.phone, 30),
    date: str(raw.date, 20),
    style: str(raw.style, 60),
    guests: str(raw.guests, 6),
    message: str(raw.message, 3000),
    consent: raw.consent === "yes",
  };

  const errors: string[] = [];
  if (enquiry.name.length < 2) errors.push("Please tell us your names.");
  if (!EMAIL.test(enquiry.email)) errors.push("Please enter a valid email.");
  if (enquiry.phone && !/^[+\d][\d\s()-]{5,29}$/.test(enquiry.phone)) errors.push("Please check your phone number.");
  if (enquiry.guests && !/^\d{1,4}$/.test(enquiry.guests)) errors.push("Guest count should be a number.");
  if (enquiry.message.length < 5) errors.push("Tell us a little about your day.");
  if (!enquiry.consent) errors.push("Please agree to the privacy policy so we can reply.");
  if (errors.length) return NextResponse.json({ error: errors.join(" ") }, { status: 422 });

  const token = str(raw["cf-turnstile-response"], 4096);
  if (!(await verifyTurnstile(token, ip))) {
    return NextResponse.json({ error: "Verification failed — please refresh and try again." }, { status: 403 });
  }

  // Deliver the lead. Wire ENQUIRY_WEBHOOK_URL to your CRM / email service.
  const hook = process.env.ENQUIRY_WEBHOOK_URL;
  if (hook) {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...enquiry, receivedAt: new Date().toISOString() }),
    });
    if (!res.ok) return NextResponse.json({ error: "We couldn't send that just now — please WhatsApp or call us." }, { status: 502 });
  } else if (process.env.NODE_ENV !== "production") {
    console.info("[enquiry] (dev, not delivered)", { ...enquiry, email: "<redacted>", phone: "<redacted>" });
  }

  return NextResponse.json({ ok: true });
}
