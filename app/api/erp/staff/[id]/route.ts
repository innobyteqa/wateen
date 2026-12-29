import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { StaffRole } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  userCode: z.string().min(2).max(20).optional(),
  name: z.string().min(1).max(100).optional(),
  role: z.nativeEnum(StaffRole).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff update" },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.userCode !== undefined) {
      data.userCode = parsed.data.userCode.trim().toUpperCase();
    }
    if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.active !== undefined) data.active = parsed.data.active;
    if (parsed.data.password) {
      data.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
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
      action: "UPDATE",
      entityType: "USER",
      entityId: updated.id,
      summary: `Updated staff account ${updated.name} (${updated.userCode})`,
    });

    return NextResponse.json({ staff: updated });
  } catch (err) {
    console.error("Update staff error:", err);
    return NextResponse.json({ error: "Failed to update staff user" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  if (id === session.userId) {
    return NextResponse.json(
      { error: "You cannot delete the currently signed-in account." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.user.findUnique({ where: { id } });
    await prisma.user.delete({ where: { id } });

    await recordAuditLog({
      session,
      action: "DELETE",
      entityType: "USER",
      entityId: id,
      summary: `Deleted staff account ${existing?.name || id} (${existing?.userCode || ""})`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete staff error:", err);
    return NextResponse.json({ error: "Failed to delete staff user" }, { status: 500 });
  }
}
