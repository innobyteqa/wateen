import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";

const itemSchema = z.object({
  name: z.string().min(1).max(120),
  sku: z.string().max(40).optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  price: z.coerce.number().min(0),
  costPrice: z.coerce.number().min(0).default(0),
  isVeg: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  categoryId: z.string().min(1),
  subcategoryId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const categoryId = sp.get("categoryId");
  const subcategoryId = sp.get("subcategoryId");
  const search = sp.get("search")?.trim();
  const availableOnly = sp.get("availableOnly") === "true";

  const items = await prisma.menuItem.findMany({
    where: {
      ...(categoryId ? { categoryId } : {}),
      ...(subcategoryId ? { subcategoryId } : {}),
      ...(availableOnly ? { isAvailable: true } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      subcategory: { select: { id: true, name: true, slug: true } },
    },
  });

  return NextResponse.json({
    items: items.map((it) => ({
      ...it,
      price: Number(it.price),
      costPrice: Number(it.costPrice),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = itemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid menu item data" },
        { status: 400 }
      );
    }

    const skuVal = parsed.data.sku?.trim() || null;
    if (skuVal) {
      const dup = await prisma.menuItem.findUnique({ where: { sku: skuVal } });
      if (dup) {
        return NextResponse.json(
          { error: `SKU "${skuVal}" is already in use.` },
          { status: 409 }
        );
      }
    }

    const created = await prisma.menuItem.create({
      data: {
        name: parsed.data.name.trim(),
        sku: skuVal,
        description: parsed.data.description?.trim() || null,
        imageUrl: parsed.data.imageUrl?.trim() || null,
        price: parsed.data.price,
        costPrice: parsed.data.costPrice,
        isVeg: parsed.data.isVeg,
        isAvailable: parsed.data.isAvailable,
        categoryId: parsed.data.categoryId,
        subcategoryId: parsed.data.subcategoryId || null,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        subcategory: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json(
      {
        item: {
          ...created,
          price: Number(created.price),
          costPrice: Number(created.costPrice),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create menu item error:", err);
    return NextResponse.json({ error: "Failed to create menu item" }, { status: 500 });
  }
}
