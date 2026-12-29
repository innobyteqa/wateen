import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  PaymentMethod,
  PaymentStatus,
  PurchaseCategory,
  PurchaseExpenseType,
} from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const purchaseItemSchema = z.object({
  itemName: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unit: z.string().min(1).default("kg"),
  unitPrice: z.coerce.number().min(0),
});

const purchaseImageSchema = z.object({
  pageOrder: z.coerce.number().int().positive().default(1),
  fileName: z.string().min(1),
  mimeType: z.string().default("image/jpeg"),
  sizeBytes: z.coerce.number().int().min(0).default(0),
  imageData: z.string().min(1),
});

const purchaseSchema = z.object({
  billNumber: z.string().optional().nullable(),
  billDate: z.string().optional(),
  expenseType: z
    .nativeEnum(PurchaseExpenseType)
    .default(PurchaseExpenseType.DAILY_PURCHASE),
  category: z.nativeEnum(PurchaseCategory).default(PurchaseCategory.VEGETABLES),
  supplierId: z.string().optional().nullable(),
  supplierName: z.string().optional().nullable(),
  quickAddSupplier: z.boolean().optional(),
  subtotal: z.coerce.number().min(0).optional(),
  taxAmount: z.coerce.number().min(0).default(0),
  paymentStatus: z.nativeEnum(PaymentStatus).default(PaymentStatus.PAID),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  receiptUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z.array(purchaseItemSchema).optional().default([]),
  images: z.array(purchaseImageSchema).optional().default([]),
});

function serializeBill(b: {
  id: string;
  billNumber: string;
  billDate: Date;
  expenseType: PurchaseExpenseType;
  category: PurchaseCategory;
  supplierId: string | null;
  supplierName: string | null;
  supplier: { id: string; name: string; company: string | null } | null;
  branchId: string | null;
  subtotal: unknown;
  taxAmount: unknown;
  totalAmount: unknown;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  receiptUrl: string | null;
  notes: string | null;
  createdById: string | null;
  createdByUserCode: string | null;
  shiftNumber: number;
  createdAt: Date;
  items: Array<{
    id: string;
    itemName: string;
    quantity: unknown;
    unit: string;
    unitPrice: unknown;
    totalPrice: unknown;
  }>;
  images?: Array<{
    id: string;
    pageOrder: number;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    imageData: string;
    createdAt: Date;
  }>;
}) {
  return {
    ...b,
    subtotal: Number(b.subtotal),
    taxAmount: Number(b.taxAmount),
    totalAmount: Number(b.totalAmount),
    items: b.items.map((it) => ({
      ...it,
      quantity: Number(it.quantity),
      unitPrice: Number(it.unitPrice),
      totalPrice: Number(it.totalPrice),
    })),
    images: b.images ?? [],
  };
}

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const category = sp.get("category") as PurchaseCategory | null;
  const expenseType = sp.get("expenseType") as PurchaseExpenseType | null;
  const supplierId = sp.get("supplierId");
  const paymentStatus = sp.get("paymentStatus") as PaymentStatus | null;
  const search = sp.get("search")?.trim();

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const bills = await prisma.purchaseBill.findMany({
    where: {
      ...(from || to ? { billDate: dateFilter } : {}),
      ...(category ? { category } : {}),
      ...(expenseType ? { expenseType } : {}),
      ...(supplierId ? { supplierId } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(search
        ? {
            OR: [
              { billNumber: { contains: search, mode: "insensitive" } },
              { supplierName: { contains: search, mode: "insensitive" } },
              { notes: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ billDate: "desc" }, { createdAt: "desc" }],
    include: {
      supplier: { select: { id: true, name: true, company: true } },
      items: true,
      images: { orderBy: { pageOrder: "asc" } },
    },
  });

  return NextResponse.json({ bills: bills.map(serializeBill) });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = purchaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid purchase bill data" },
        { status: 400 }
      );
    }

    const branch = await getActiveBranch(session.branchId);
    const shiftNumber = branch?.activeShiftNumber ?? 1;
    const data = parsed.data;

    let supplierId = data.supplierId || null;
    let supplierName = data.supplierName?.trim() || null;

    if (supplierId) {
      const sup = await prisma.supplier.findUnique({ where: { id: supplierId } });
      if (sup) supplierName = sup.name;
    } else if (supplierName && data.quickAddSupplier) {
      const createdSup = await prisma.supplier.create({
        data: { name: supplierName },
      });
      supplierId = createdSup.id;
    }

    const itemsToCreate = data.items.map((it) => {
      const totalPrice = Number((it.quantity * it.unitPrice).toFixed(2));
      return {
        itemName: it.itemName.trim(),
        quantity: it.quantity,
        unit: it.unit.trim() || "kg",
        unitPrice: it.unitPrice,
        totalPrice,
      };
    });

    const computedSubtotal =
      itemsToCreate.length > 0
        ? itemsToCreate.reduce((sum, it) => sum + it.totalPrice, 0)
        : Number(data.subtotal ?? 0);

    if (computedSubtotal <= 0 && itemsToCreate.length === 0) {
      return NextResponse.json(
        { error: "Add at least one purchase item or enter a bill subtotal greater than 0." },
        { status: 400 }
      );
    }

    const totalAmount = Number((computedSubtotal + data.taxAmount).toFixed(2));
    const billDate = data.billDate ? new Date(data.billDate) : new Date();
    const billNumber =
      data.billNumber?.trim() ||
      `PUR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;

    const imagesToCreate = data.images.map((img, idx) => ({
      pageOrder: img.pageOrder || idx + 1,
      fileName: img.fileName,
      mimeType: img.mimeType || "image/jpeg",
      sizeBytes: img.sizeBytes || img.imageData.length,
      imageData: img.imageData,
    }));

    const created = await prisma.purchaseBill.create({
      data: {
        billNumber,
        billDate,
        expenseType: data.expenseType,
        category: data.category,
        supplierId,
        supplierName,
        branchId: branch?.id ?? null,
        subtotal: computedSubtotal,
        taxAmount: data.taxAmount,
        totalAmount,
        paymentStatus: data.paymentStatus,
        paymentMethod: data.paymentMethod,
        receiptUrl: data.receiptUrl?.trim() || null,
        notes: data.notes?.trim() || null,
        createdById: session.userId,
        createdByUserCode: session.userCode,
        shiftNumber,
        items: { create: itemsToCreate },
        images: { create: imagesToCreate },
      },
      include: {
        supplier: { select: { id: true, name: true, company: true } },
        items: true,
        images: { orderBy: { pageOrder: "asc" } },
      },
    });

    await recordAuditLog({
      session,
      shiftNumber,
      action: "CREATE",
      entityType: "PURCHASE",
      entityId: created.id,
      summary: `Created ${data.expenseType} bill ${created.billNumber} (${imagesToCreate.length} photo page(s))`,
      amount: totalAmount,
      paymentMethod: data.paymentMethod,
      details: {
        billNumber: created.billNumber,
        expenseType: data.expenseType,
        category: data.category,
        supplierName,
        imagePages: imagesToCreate.length,
      },
    });

    return NextResponse.json({ bill: serializeBill(created) }, { status: 201 });
  } catch (err) {
    console.error("Create purchase bill error:", err);
    return NextResponse.json(
      { error: "Failed to create purchase bill" },
      { status: 500 }
    );
  }
}
