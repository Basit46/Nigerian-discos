import { NextResponse } from "next/server";
import {
  HISTORY_RANGES,
  isEntityKind,
  isHistoryRange,
  type EntityKind,
  type HistoryRange,
} from "@/lib/history-shared";

export const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};

type Parsed =
  | { ok: true; kind: EntityKind; range: HistoryRange }
  | { ok: false; response: NextResponse };

export function parseHistoryParams(kind: string, url: URL): Parsed {
  const range = url.searchParams.get("range") ?? "24h";

  if (!isEntityKind(kind)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unknown kind" }, { status: 404 }),
    };
  }

  if (!isHistoryRange(range)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `range must be one of ${HISTORY_RANGES.join(", ")}` },
        { status: 400 },
      ),
    };
  }

  return { ok: true, kind, range };
}

export function serverError(message: string, error: unknown) {
  console.error(error);
  return NextResponse.json({ error: message }, { status: 500 });
}
