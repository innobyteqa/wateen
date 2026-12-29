import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OrderStatus } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  notes: z.string().optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, branch: true },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({
    order: {
      ...order,
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      tax: Number(order.tax),
      deliveryCharge: Number(order.deliveryCharge),
      total: Number(order.total),
      cashTendered: Number(order.cashTendered),
      changeAmount: Number(order.changeAmount),
      cashAmount: Number(order.cashAmount),
      cardAmount: Number(order.cardAmount),
      items: order.items.map((it) => ({
        ...it,
        unitPrice: Number(it.unitPrice),
        total: Number(it.total),
      })),
    },
  });
}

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
      return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.notes !== undefined
          ? { notes: parsed.data.notes?.trim() || null }
          : {}),
      },
      include: { items: true },
    });

    await recordAuditLog({
      session,
      action: "UPDATE",
      entityType: "ORDER",
      entityId: updated.id,
      summary: `Updated order ${updated.orderNumber} status to ${updated.status}`,
      amount: Number(updated.total),
      paymentMethod: updated.paymentMethod,
    });

    return NextResponse.json({
      order: {
        ...updated,
        subtotal: Number(updated.subtotal),
        discount: Number(updated.discount),
        tax: Number(updated.tax),
        deliveryCharge: Number(updated.deliveryCharge),
        total: Number(updated.total),
        cashTendered: Number(updated.cashTendered),
        changeAmount: Number(updated.changeAmount),
        cashAmount: Number(updated.cashAmount),
        cardAmount: Number(updated.cardAmount),
        items: updated.items.map((it) => ({
          ...it,
          unitPrice: Number(it.unitPrice),
          total: Number(it.total),
        })),
      },
    });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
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
    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    await prisma.order.delete({ where: { id } });

    await recordAuditLog({
      session,
      action: "DELETE",
      entityType: "ORDER",
      entityId: id,
      summary: `Deleted order ${existing.orderNumber}`,
      amount: Number(existing.total),
      paymentMethod: existing.paymentMethod,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete order error:", err);
    return NextResponse.json({ error: "Failed to delete order" }, { status: 500 });
  }
}
