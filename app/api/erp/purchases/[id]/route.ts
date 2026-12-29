import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  PaymentMethod,
  PaymentStatus,
  PurchaseCategory,
  PurchaseExpenseType,
} from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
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

const updateSchema = z.object({
  billNumber: z.string().optional(),
  billDate: z.string().optional(),
  expenseType: z.nativeEnum(PurchaseExpenseType).optional(),
  category: z.nativeEnum(PurchaseCategory).optional(),
  supplierId: z.string().optional().nullable(),
  supplierName: z.string().optional().nullable(),
  subtotal: z.coerce.number().min(0).optional(),
  taxAmount: z.coerce.number().min(0).optional(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  receiptUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z.array(purchaseItemSchema).optional(),
  images: z.array(purchaseImageSchema).optional(),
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
        { error: parsed.error.issues[0]?.message || "Invalid purchase update" },
        { status: 400 }
      );
    }

    const existing = await prisma.purchaseBill.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Purchase bill not found" }, { status: 404 });
    }

    const data = parsed.data;
    const updateData: Record<string, unknown> = {};

    if (data.billNumber !== undefined) updateData.billNumber = data.billNumber.trim();
    if (data.billDate !== undefined) updateData.billDate = new Date(data.billDate);
    if (data.expenseType !== undefined) updateData.expenseType = data.expenseType;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.paymentStatus !== undefined) updateData.paymentStatus = data.paymentStatus;
    if (data.paymentMethod !== undefined) updateData.paymentMethod = data.paymentMethod;
    if (data.receiptUrl !== undefined) updateData.receiptUrl = data.receiptUrl?.trim() || null;
    if (data.notes !== undefined) updateData.notes = data.notes?.trim() || null;

    if (data.supplierId !== undefined) {
      updateData.supplierId = data.supplierId || null;
      if (data.supplierId) {
        const sup = await prisma.supplier.findUnique({ where: { id: data.supplierId } });
        if (sup) updateData.supplierName = sup.name;
      } else if (data.supplierName !== undefined) {
        updateData.supplierName = data.supplierName?.trim() || null;
      }
    } else if (data.supplierName !== undefined) {
      updateData.supplierName = data.supplierName?.trim() || null;
    }

    const taxAmount =
      data.taxAmount !== undefined ? data.taxAmount : Number(existing.taxAmount);

    if (data.items !== undefined) {
      const itemsToCreate = data.items.map((it) => ({
        itemName: it.itemName.trim(),
        quantity: it.quantity,
        unit: it.unit.trim() || "kg",
        unitPrice: it.unitPrice,
        totalPrice: Number((it.quantity * it.unitPrice).toFixed(2)),
      }));
      const subtotal =
        itemsToCreate.length > 0
          ? itemsToCreate.reduce((s, it) => s + it.totalPrice, 0)
          : Number(data.subtotal ?? existing.subtotal);
      updateData.subtotal = subtotal;
      updateData.taxAmount = taxAmount;
      updateData.totalAmount = Number((subtotal + taxAmount).toFixed(2));

      await prisma.purchaseBillItem.deleteMany({ where: { purchaseBillId: id } });
      updateData.items = { create: itemsToCreate };
    } else if (data.subtotal !== undefined || data.taxAmount !== undefined) {
      const subtotal = Number(data.subtotal ?? existing.subtotal);
      updateData.subtotal = subtotal;
      updateData.taxAmount = taxAmount;
      updateData.totalAmount = Number((subtotal + taxAmount).toFixed(2));
    }

    if (data.images !== undefined) {
      await prisma.purchaseBillImage.deleteMany({ where: { purchaseBillId: id } });
      updateData.images = {
        create: data.images.map((img, idx) => ({
          pageOrder: img.pageOrder || idx + 1,
          fileName: img.fileName,
          mimeType: img.mimeType || "image/jpeg",
          sizeBytes: img.sizeBytes || img.imageData.length,
          imageData: img.imageData,
        })),
      };
    }

    const updated = await prisma.purchaseBill.update({
      where: { id },
      data: updateData,
      include: {
        supplier: { select: { id: true, name: true, company: true } },
        items: true,
        images: { orderBy: { pageOrder: "asc" } },
      },
    });

    await recordAuditLog({
      session,
      action: "UPDATE",
      entityType: "PURCHASE",
      entityId: updated.id,
      summary: `Updated purchase bill ${updated.billNumber} (${updated.expenseType})`,
      amount: Number(updated.totalAmount),
      paymentMethod: updated.paymentMethod,
    });

    return NextResponse.json({
      bill: {
        ...updated,
        subtotal: Number(updated.subtotal),
        taxAmount: Number(updated.taxAmount),
        totalAmount: Number(updated.totalAmount),
        items: updated.items.map((it) => ({
          ...it,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          totalPrice: Number(it.totalPrice),
        })),
        images: updated.images,
      },
    });
  } catch (err) {
    console.error("Update purchase bill error:", err);
    return NextResponse.json({ error: "Failed to update purchase bill" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  const { id } = await params;
  try {
    const existing = await prisma.purchaseBill.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Purchase bill not found" }, { status: 404 });
    }
    await prisma.purchaseBill.delete({ where: { id } });

    await recordAuditLog({
      session,
      action: "DELETE",
      entityType: "PURCHASE",
      entityId: id,
      summary: `Deleted purchase bill ${existing.billNumber}`,
      amount: Number(existing.totalAmount),
      paymentMethod: existing.paymentMethod,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete purchase bill error:", err);
    return NextResponse.json({ error: "Failed to delete purchase bill" }, { status: 500 });
  }
}
