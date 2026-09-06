import { NextResponse } from "next/server";

export async function GET() {
  const domain = process.env.METERED_DOMAIN;
  const secret = process.env.METERED_SECRET_KEY;

  if (!domain || !secret) {
    return NextResponse.json({ error: "TURN service is not configured." }, { status: 503 });
  }

  try {
    const response = await fetch(
      `https://${domain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(secret)}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      return NextResponse.json({ error: "TURN credentials could not be loaded." }, { status: 502 });
    }

    const iceServers = await response.json();
    return NextResponse.json({ iceServers });
  } catch {
    return NextResponse.json({ error: "TURN credentials could not be loaded." }, { status: 502 });
  }
}