import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  identifier: z.string().min(1).optional(),
  email: z.string().min(1).optional(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter your email or User ID and password." },
        { status: 400 }
      );
    }

    const rawId = (parsed.data.identifier || parsed.data.email || "").trim();
    if (!rawId) {
      return NextResponse.json(
        { error: "Email or User ID is required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: rawId.toLowerCase() },
          { userCode: rawId.toUpperCase() },
        ],
      },
      include: { branch: true },
    });

    if (!user || !user.active) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const userCode = user.userCode || `USR-${user.id.slice(-4).toUpperCase()}`;

    const token = await signSessionToken({
      userId: user.id,
      userCode,
      email: user.email,
      name: user.name,
      role: user.role,
      branchId: user.branchId,
    });

    await recordAuditLog({
      userId: user.id,
      userCode,
      userName: user.name,
      userRole: user.role,
      action: "LOGIN",
      entityType: "USER",
      entityId: user.id,
      summary: `Staff ${user.name} (${userCode}) signed in`,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        userCode,
        email: user.email,
        name: user.name,
        role: user.role,
        branchId: user.branchId,
        branch: user.branch,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Failed to authenticate." },
      { status: 500 }
    );
  }
}
