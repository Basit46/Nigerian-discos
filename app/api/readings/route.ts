import { NextResponse } from "next/server";
import { ingestReadings } from "@/lib/readings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { discos, gencos } = await ingestReadings();
    return NextResponse.json({ ok: true, saved: { discos, gencos } });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { ok: false, error: String(error) },
      { status: 500 },
    );
  }
}
