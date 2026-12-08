import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { slugify } from "@/lib/format";

const subSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(80),
  description: z.string().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const categoryId = req.nextUrl.searchParams.get("categoryId");
  const subcategories = await prisma.menuSubcategory.findMany({
    where: categoryId ? { categoryId } : undefined,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { category: true, _count: { select: { items: true } } },
  });

  return NextResponse.json({ subcategories });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = subSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid subcategory data" },
        { status: 400 }
      );
    }

    const name = parsed.data.name.trim();
    const slug = slugify(name);
    if (!slug) {
      return NextResponse.json({ error: "Invalid subcategory name" }, { status: 400 });
    }

    const existing = await prisma.menuSubcategory.findUnique({
      where: { categoryId_slug: { categoryId: parsed.data.categoryId, slug } },
    });
    if (existing) {
      return NextResponse.json(
        { error: "This subcategory already exists under the selected category." },
        { status: 409 }
      );
    }

    const subcategory = await prisma.menuSubcategory.create({
      data: {
        categoryId: parsed.data.categoryId,
        name,
        slug,
        description: parsed.data.description?.trim() || null,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
      include: { _count: { select: { items: true } } },
    });

    return NextResponse.json({ subcategory }, { status: 201 });
  } catch (err) {
    console.error("Create subcategory error:", err);
    return NextResponse.json({ error: "Failed to create subcategory" }, { status: 500 });
  }
}
