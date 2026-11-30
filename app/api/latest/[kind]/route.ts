import { NextResponse } from "next/server";
import { getLatest, isEntityKind } from "@/lib/history";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;

  if (!isEntityKind(kind)) {
    return NextResponse.json({ error: "Unknown kind" }, { status: 404 });
  }

  try {
    const readings = await getLatest(kind);

    return NextResponse.json(
      { kind, readings },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to load readings" },
      { status: 500 },
    );
  }
}
