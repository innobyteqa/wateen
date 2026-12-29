import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { StaffRole } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createStaffSchema = z.object({
  userCode: z.string().min(2).max(20).optional(),
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(StaffRole).default(StaffRole.CASHIER),
  active: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      userCode: true,
      email: true,
      name: true,
      role: true,
      active: true,
      branchId: true,
      createdAt: true,
      branch: { select: { name: true, code: true } },
    },
  });

  return NextResponse.json({ staff: users });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff data" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "A staff account with this email already exists." },
        { status: 409 }
      );
    }

    const count = await prisma.user.count();
    const prefix = parsed.data.role === "CASHIER" ? "CSH" : parsed.data.role.slice(0, 3);
    const userCode =
      parsed.data.userCode?.trim().toUpperCase() ||
      `${prefix}-${String(count + 1).padStart(3, "0")}`;

    const dupCode = await prisma.user.findUnique({ where: { userCode } });
    if (dupCode) {
      return NextResponse.json(
        { error: `User ID "${userCode}" is already taken.` },
        { status: 409 }
      );
    }

    const branch = await getActiveBranch(session.branchId);
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const created = await prisma.user.create({
      data: {
        userCode,
        name: parsed.data.name.trim(),
        email,
        passwordHash,
        role: parsed.data.role,
        active: parsed.data.active,
        branchId: branch?.id ?? null,
      },
      select: {
        id: true,
        userCode: true,
        email: true,
        name: true,
        role: true,
        active: true,
        branchId: true,
        createdAt: true,
        branch: { select: { name: true, code: true } },
      },
    });

    await recordAuditLog({
      session,
      action: "CREATE",
      entityType: "USER",
      entityId: created.id,
      summary: `Created staff account ${created.name} (${created.userCode}, ${created.role})`,
    });

    return NextResponse.json({ staff: created }, { status: 201 });
  } catch (err) {
    console.error("Create staff error:", err);
    return NextResponse.json({ error: "Failed to create staff user" }, { status: 500 });
  }
}
