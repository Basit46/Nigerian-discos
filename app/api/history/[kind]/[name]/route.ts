import { NextRequest, NextResponse } from "next/server";
import { CACHE_HEADERS, parseHistoryParams, serverError } from "@/lib/api";
import { getHistory, resolveName } from "@/lib/history";
import {
  TIMEZONE,
  bucketMinutes,
  type HistoryResponse,
} from "@/lib/history-shared";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ kind: string; name: string }> },
) {
  const { kind: rawKind, name } = await params;
  const parsed = parseHistoryParams(rawKind, req.nextUrl);

  if (!parsed.ok) return parsed.response;

  const { kind, range } = parsed;

  try {
    const resolved = await resolveName(kind, decodeURIComponent(name));

    if (!resolved) {
      return NextResponse.json({ error: `Unknown ${kind}` }, { status: 404 });
    }

    const body: HistoryResponse = {
      kind,
      name: resolved,
      range,
      timezone: TIMEZONE,
      bucketMinutes: bucketMinutes(range),
      points: await getHistory(kind, resolved, range),
    };

    return NextResponse.json(body, { headers: CACHE_HEADERS });
  } catch (error) {
    return serverError("Failed to load history", error);
  }
}
