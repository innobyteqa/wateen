import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";

const supplierSchema = z.object({
  name: z.string().min(1).max(120),
  company: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  active: z.boolean().default(true),
});

export async function GET() {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const suppliers = await prisma.supplier.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: {
      purchaseBills: {
        select: { totalAmount: true, paymentStatus: true },
      },
    },
  });

  return NextResponse.json({
    suppliers: suppliers.map((s) => {
      const totalSpend = s.purchaseBills.reduce(
        (sum, b) => sum + Number(b.totalAmount),
        0
      );
      const unpaidAmount = s.purchaseBills
        .filter((b) => b.paymentStatus !== "PAID")
        .reduce((sum, b) => sum + Number(b.totalAmount), 0);
      return {
        id: s.id,
        name: s.name,
        company: s.company,
        phone: s.phone,
        email: s.email,
        address: s.address,
        notes: s.notes,
        active: s.active,
        createdAt: s.createdAt,
        billCount: s.purchaseBills.length,
        totalSpend,
        unpaidAmount,
      };
    }),
  });
}

export async function POST(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid supplier data" },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: parsed.data.name.trim(),
        company: parsed.data.company?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        email: parsed.data.email?.trim() || null,
        address: parsed.data.address?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        active: parsed.data.active,
      },
    });

    return NextResponse.json(
      { supplier: { ...supplier, billCount: 0, totalSpend: 0, unpaidAmount: 0 } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create supplier error:", err);
    return NextResponse.json({ error: "Failed to create supplier" }, { status: 500 });
  }
}
