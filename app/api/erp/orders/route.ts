import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DaypartSection, OrderStatus, OrderType, PaymentMethod } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { getActiveBranch, requireApiSession } from "@/lib/auth";
import { resolveDaypartForDate } from "@/lib/daypart";
import { recordAuditLog } from "@/lib/audit";

const orderItemSchema = z.object({
  menuItemId: z.string().optional().nullable(),
  itemName: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().min(0),
});

const orderSchema = z.object({
  orderType: z.nativeEnum(OrderType),
  tableNumber: z.string().optional().nullable(),
  customerName: z.string().optional().nullable(),
  customerPhone: z.string().optional().nullable(),
  deliveryLocation: z.string().optional().nullable(),
  driverName: z.string().optional().nullable(),
  status: z.nativeEnum(OrderStatus).default(OrderStatus.COMPLETED),
  paymentMethod: z.nativeEnum(PaymentMethod),
  discountType: z.enum(["FIXED", "PERCENT"]).default("FIXED"),
  discountValue: z.coerce.number().min(0).default(0),
  deliveryCharge: z.coerce.number().min(0).default(0),
  cashTendered: z.coerce.number().min(0).default(0),
  cashAmount: z.coerce.number().min(0).default(0),
  cardAmount: z.coerce.number().min(0).default(0),
  notes: z.string().optional().nullable(),
  items: z.array(orderItemSchema).min(1),
});

function serializeOrder(o: {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  tableNumber: string | null;
  customerName: string | null;
  customerPhone: string | null;
  deliveryLocation: string | null;
  driverName: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  daypart: DaypartSection;
  shiftNumber: number;
  subtotal: unknown;
  discount: unknown;
  tax: unknown;
  deliveryCharge: unknown;
  total: unknown;
  cashTendered: unknown;
  changeAmount: unknown;
  cashAmount: unknown;
  cardAmount: unknown;
  notes: string | null;
  branchId: string | null;
  createdById: string | null;
  createdByUserCode: string | null;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    menuItemId: string | null;
    itemName: string;
    quantity: number;
    unitPrice: unknown;
    total: unknown;
  }>;
}) {
  return {
    ...o,
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    tax: Number(o.tax),
    deliveryCharge: Number(o.deliveryCharge),
    total: Number(o.total),
    cashTendered: Number(o.cashTendered),
    changeAmount: Number(o.changeAmount),
    cashAmount: Number(o.cashAmount),
    cardAmount: Number(o.cardAmount),
    items: o.items.map((it) => ({
      ...it,
      unitPrice: Number(it.unitPrice),
      total: Number(it.total),
    })),
  };
}

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const orderType = sp.get("orderType") as OrderType | null;
  const status = sp.get("status") as OrderStatus | null;
  const daypart = sp.get("daypart") as DaypartSection | null;
  const shiftNumber = sp.get("shiftNumber");
  const search = sp.get("search")?.trim();

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);

  const orders = await prisma.order.findMany({
    where: {
      ...(from || to ? { createdAt: dateFilter } : {}),
      ...(orderType ? { orderType } : {}),
      ...(status ? { status } : {}),
      ...(daypart ? { daypart } : {}),
      ...(shiftNumber ? { shiftNumber: Number(shiftNumber) } : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search, mode: "insensitive" } },
              { customerName: { contains: search, mode: "insensitive" } },
              { customerPhone: { contains: search, mode: "insensitive" } },
              { tableNumber: { contains: search, mode: "insensitive" } },
              { driverName: { contains: search, mode: "insensitive" } },
              { createdByUserCode: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });

  return NextResponse.json({ orders: orders.map(serializeOrder) });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireApiSession();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.orderType === OrderType.DELIVERY) {
      if (!data.customerPhone?.trim()) {
        return NextResponse.json(
          { error: "Customer mobile number is required for Delivery orders." },
          { status: 400 }
        );
      }
      if (!data.deliveryLocation?.trim()) {
        return NextResponse.json(
          { error: "Delivery location is required for Delivery orders." },
          { status: 400 }
        );
      }
    }

    const branch = await getActiveBranch(session.branchId);
    const taxRate = branch ? Number(branch.taxRate) : 0;
    const shiftNumber = branch?.activeShiftNumber ?? 1;
    const now = new Date();
    const daypart = resolveDaypartForDate(now, branch);

    const menuIds = data.items
      .map((it) => it.menuItemId)
      .filter((id): id is string => Boolean(id));
    const dbItems = menuIds.length
      ? await prisma.menuItem.findMany({ where: { id: { in: menuIds } } })
      : [];
    const dbItemMap = new Map(dbItems.map((m) => [m.id, m]));

    const orderItems = data.items.map((it) => {
      const dbItem = it.menuItemId ? dbItemMap.get(it.menuItemId) : undefined;
      const unitPrice = dbItem ? Number(dbItem.price) : it.unitPrice;
      const itemName = dbItem ? dbItem.name : it.itemName.trim();
      const total = Number((unitPrice * it.quantity).toFixed(2));
      return {
        menuItemId: dbItem ? dbItem.id : null,
        itemName,
        quantity: it.quantity,
        unitPrice,
        total,
      };
    });

    const subtotal = Number(
      orderItems.reduce((sum, it) => sum + it.total, 0).toFixed(2)
    );
    const rawDiscount =
      data.discountType === "PERCENT"
        ? (subtotal * Math.min(100, data.discountValue)) / 100
        : data.discountValue;
    const discount = Number(Math.min(subtotal, Math.max(0, rawDiscount)).toFixed(2));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number(((taxable * taxRate) / 100).toFixed(2));
    const deliveryCharge = Number(Math.max(0, data.deliveryCharge).toFixed(2));
    const total = Number((taxable + tax + deliveryCharge).toFixed(2));

    let cashAmount = 0;
    let cardAmount = 0;
    let cashTendered = 0;
    let changeAmount = 0;

    if (data.paymentMethod === PaymentMethod.CASH) {
      cashAmount = total;
      cashTendered = data.cashTendered > 0 ? data.cashTendered : total;
      changeAmount = Number(Math.max(0, cashTendered - total).toFixed(2));
    } else if (data.paymentMethod === PaymentMethod.CARD) {
      cardAmount = total;
    } else if (data.paymentMethod === PaymentMethod.SPLIT) {
      cashAmount = Number(Math.min(total, data.cashAmount).toFixed(2));
      cardAmount = Number(Math.max(0, total - cashAmount).toFixed(2));
      cashTendered = cashAmount;
    }

    const count = await prisma.order.count();
    const orderNumber = `WTN-${1001 + count + Math.floor(Math.random() * 10)}`;

    const created = await prisma.order.create({
      data: {
        orderNumber,
        orderType: data.orderType,
        tableNumber: data.tableNumber?.trim() || null,
        customerName: data.customerName?.trim() || null,
        customerPhone: data.customerPhone?.trim() || null,
        deliveryLocation: data.deliveryLocation?.trim() || null,
        driverName:
          data.orderType === OrderType.DELIVERY
            ? data.driverName?.trim() || "Common"
            : null,
        status: data.status,
        paymentMethod: data.paymentMethod,
        daypart,
        shiftNumber,
        subtotal,
        discount,
        tax,
        deliveryCharge,
        total,
        cashTendered,
        changeAmount,
        cashAmount,
        cardAmount,
        notes: data.notes?.trim() || null,
        branchId: branch?.id ?? null,
        createdById: session.userId,
        createdByUserCode: session.userCode,
        items: { create: orderItems },
      },
      include: { items: true },
    });

    await recordAuditLog({
      session,
      shiftNumber,
      action: "CREATE",
      entityType: "ORDER",
      entityId: created.id,
      summary: `Created ${data.orderType} bill ${created.orderNumber} (${daypart})`,
      amount: total,
      paymentMethod: data.paymentMethod,
      details: {
        orderNumber: created.orderNumber,
        orderType: data.orderType,
        daypart,
        deliveryCharge,
        itemCount: orderItems.length,
      },
    });

    return NextResponse.json({ order: serializeOrder(created) }, { status: 201 });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
