import { NextRequest, NextResponse } from "next/server";
import { listSolvedCPProblemIds } from "@/lib/store";

export async function GET(request: NextRequest) {
  const sessionKey = request.nextUrl.searchParams.get("sessionKey")?.trim();
  if (!sessionKey) {
    return NextResponse.json({ solvedProblemIds: [] });
  }

  try {
    const solvedProblemIds = await listSolvedCPProblemIds(sessionKey);
    return NextResponse.json({ solvedProblemIds });
  } catch (err) {
    console.error("GET /api/session/submissions error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil riwayat submission CP." },
      { status: 500 }
    );
  }
}
