import { NextResponse } from "next/server";
import { getActiveBranch, getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const branch = await getActiveBranch(session.branchId);
  return NextResponse.json({
    user: session,
    branch: branch
      ? {
          id: branch.id,
          code: branch.code,
          name: branch.name,
          currency: branch.currency,
          taxRate: Number(branch.taxRate),
          address: branch.address,
          phone: branch.phone,
        }
      : null,
  });
}
