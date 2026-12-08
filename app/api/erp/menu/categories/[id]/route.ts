import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { slugify } from "@/lib/format";

const updateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid data" },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) {
      const name = parsed.data.name.trim();
      data.name = name;
      data.slug = slugify(name);
    }
    if (parsed.data.description !== undefined) {
      data.description = parsed.data.description?.trim() || null;
    }
    if (parsed.data.sortOrder !== undefined) data.sortOrder = parsed.data.sortOrder;
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;

    const category = await prisma.menuCategory.update({
      where: { id },
      data,
      include: {
        subcategories: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
        _count: { select: { items: true } },
      },
    });

    return NextResponse.json({ category });
  } catch (err) {
    console.error("Update category error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const itemCount = await prisma.menuItem.count({ where: { categoryId: id } });
    if (itemCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete category with ${itemCount} menu item(s). Reassign or delete those items first.` },
        { status: 400 }
      );
    }
    await prisma.menuCategory.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete category error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
