import { NextResponse } from "next/server";
import { serverError } from "@/lib/api";
import { getLatest } from "@/lib/history";
import { isEntityKind } from "@/lib/history-shared";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;

  if (!isEntityKind(kind)) {
    return NextResponse.json({ error: "Unknown kind" }, { status: 404 });
  }

  try {
    return NextResponse.json(
      { kind, readings: await getLatest(kind) },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    return serverError("Failed to load readings", error);
  }
}
