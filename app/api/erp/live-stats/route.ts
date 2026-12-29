import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import { computeLiveBalances } from "@/lib/balances";

export const dynamic = "force-dynamic";

export async function GET() {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const live = await computeLiveBalances(session.branchId);
  return NextResponse.json(live);
}
