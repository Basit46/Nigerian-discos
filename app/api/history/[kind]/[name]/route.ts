import { NextRequest, NextResponse } from "next/server";
import {
  HISTORY_RANGES,
  TIMEZONE,
  getHistory,
  isEntityKind,
  isHistoryRange,
  resolveName,
} from "@/lib/history";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ kind: string; name: string }> },
) {
  const { kind, name } = await params;
  const range = req.nextUrl.searchParams.get("range") ?? "24h";

  if (!isEntityKind(kind)) {
    return NextResponse.json({ error: "Unknown kind" }, { status: 404 });
  }

  if (!isHistoryRange(range)) {
    return NextResponse.json(
      { error: `range must be one of ${HISTORY_RANGES.join(", ")}` },
      { status: 400 },
    );
  }

  try {
    const resolved = await resolveName(kind, decodeURIComponent(name));

    if (!resolved) {
      return NextResponse.json({ error: `Unknown ${kind}` }, { status: 404 });
    }

    const points = await getHistory(kind, resolved, range);

    return NextResponse.json(
      { kind, name: resolved, range, timezone: TIMEZONE, points },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to load history" },
      { status: 500 },
    );
  }
}
