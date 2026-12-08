import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";

const updateSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  sku: z.string().max(40).optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  price: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  isVeg: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  categoryId: z.string().min(1).optional(),
  subcategoryId: z.string().optional().nullable(),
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
    if (parsed.data.name !== undefined) data.name = parsed.data.name.trim();
    if (parsed.data.sku !== undefined) data.sku = parsed.data.sku?.trim() || null;
    if (parsed.data.description !== undefined) {
      data.description = parsed.data.description?.trim() || null;
    }
    if (parsed.data.imageUrl !== undefined) {
      data.imageUrl = parsed.data.imageUrl?.trim() || null;
    }
    if (parsed.data.price !== undefined) data.price = parsed.data.price;
    if (parsed.data.costPrice !== undefined) data.costPrice = parsed.data.costPrice;
    if (parsed.data.isVeg !== undefined) data.isVeg = parsed.data.isVeg;
    if (parsed.data.isAvailable !== undefined) data.isAvailable = parsed.data.isAvailable;
    if (parsed.data.categoryId !== undefined) data.categoryId = parsed.data.categoryId;
    if (parsed.data.subcategoryId !== undefined) {
      data.subcategoryId = parsed.data.subcategoryId || null;
    }

    const updated = await prisma.menuItem.update({
      where: { id },
      data,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        subcategory: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json({
      item: {
        ...updated,
        price: Number(updated.price),
        costPrice: Number(updated.costPrice),
      },
    });
  } catch (err) {
    console.error("Update menu item error:", err);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 500 });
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
    await prisma.menuItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete menu item error:", err);
    return NextResponse.json({ error: "Failed to delete menu item" }, { status: 500 });
  }
}
