import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const SESSION_COOKIE_NAME = "wateen_erp_session";

export interface SessionPayload {
  userId: string;
  userCode: string;
  email: string;
  name: string;
  role: string;
  branchId: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.NEXTAUTH_SECRET ||
    "wateen_erp_super_secure_jwt_secret_key_32chars_min";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.userId || !payload.email) return null;
    return {
      userId: String(payload.userId),
      userCode: String(payload.userCode ?? "USR-000"),
      email: String(payload.email),
      name: String(payload.name ?? "Staff"),
      role: String(payload.role ?? "CASHIER"),
      branchId: payload.branchId ? String(payload.branchId) : null,
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const user = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: {
      id: true,
      userCode: true,
      email: true,
      name: true,
      role: true,
      branchId: true,
      active: true,
    },
  });

  if (!user || !user.active) return null;

  return {
    userId: user.id,
    userCode: user.userCode || `USR-${user.id.slice(-4).toUpperCase()}`,
    email: user.email,
    name: user.name,
    role: user.role,
    branchId: user.branchId,
  };
}

export async function getActiveBranch(branchId?: string | null) {
  if (branchId) {
    const found = await prisma.branch.findUnique({ where: { id: branchId } });
    if (found) return found;
  }
  const first = await prisma.branch.findFirst({
    where: { active: true },
    orderBy: { createdAt: "asc" },
  });
  return first;
}

export async function requireApiSession() {
  const session = await getSessionUser();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  return { session, errorResponse: null };
}
