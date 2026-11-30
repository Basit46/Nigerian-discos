import { NextRequest, NextResponse } from "next/server";
import { CACHE_HEADERS, parseHistoryParams, serverError } from "@/lib/api";
import { getHistoryForAll } from "@/lib/history";
import {
  TIMEZONE,
  bucketMinutes,
  type HistorySeriesResponse,
} from "@/lib/history-shared";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ kind: string }> },
) {
  const parsed = parseHistoryParams((await params).kind, req.nextUrl);

  if (!parsed.ok) return parsed.response;

  const { kind, range } = parsed;

  try {
    const body: HistorySeriesResponse = {
      kind,
      range,
      timezone: TIMEZONE,
      bucketMinutes: bucketMinutes(range),
      series: await getHistoryForAll(kind, range),
    };

    return NextResponse.json(body, { headers: CACHE_HEADERS });
  } catch (error) {
    return serverError("Failed to load history", error);
  }
}
