"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import {
  formatCurrency,
  formatDateTime,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

export interface PrintableOrder {
  id: string;
  orderNumber: string;
  orderType: string;
  tableNumber: string | null;
  customerName: string | null;
  customerPhone: string | null;
  status: string;
  paymentMethod: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  cashTendered?: number;
  changeAmount?: number;
  cashAmount?: number;
  cardAmount?: number;
  notes?: string | null;
  createdAt: string;
  items: Array<{
    id?: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
}

export function ReceiptModal({
  order,
  branchName = "Wateen Main Kitchen & Dine-In",
  branchAddress = "Al Sadd Street, Building 42, Doha, Qatar",
  branchPhone = "+974 4412 8890",
  currency = "QAR",
  onClose,
}: {
  order: PrintableOrder | null;
  branchName?: string;
  branchAddress?: string | null;
  branchPhone?: string | null;
  currency?: string;
  onClose: () => void;
}) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block">
      <div className="w-full max-w-md bg-[#202020] border border-[#333333] rounded-[10px] shadow-2xl overflow-hidden print:max-w-none print:border-0 print:shadow-none print:rounded-none print:bg-white">
        {/* Modal Header (hidden in print) */}
        <div className="px-5 py-3 border-b border-[#2e2e2e] flex items-center justify-between print:hidden">
          <h3 className="text-sm font-black text-white">
            Bill Receipt • {order.orderNumber}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-[6px] bg-[#faedcd] hover:bg-[#ebd59f] text-[#1c1c1c] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={13} />
              <span>Print Bill</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-[#2c2c2c] text-neutral-400 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Printable Thermal/A4 Receipt Body */}
        <div className="p-6 bg-white text-black font-mono text-xs space-y-4 max-h-[78vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-4">
          <div className="text-center border-b border-dashed border-neutral-400 pb-3 space-y-0.5">
            <div className="text-base font-black uppercase tracking-wider">
              WATEEN RESTAURANT
            </div>
            <div className="text-[11px] font-semibold">{branchName}</div>
            {branchAddress && (
              <div className="text-[10px] text-neutral-600">{branchAddress}</div>
            )}
            {branchPhone && (
              <div className="text-[10px] text-neutral-600">Tel: {branchPhone}</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-y-1 text-[11px] border-b border-dashed border-neutral-400 pb-3">
            <div>
              <span className="text-neutral-500">Bill #:</span>{" "}
              <span className="font-bold">{order.orderNumber}</span>
            </div>
            <div className="text-right">
              <span className="text-neutral-500">Type:</span>{" "}
              <span className="font-bold">
                {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
              </span>
            </div>
            <div>
              <span className="text-neutral-500">Date:</span>{" "}
              <span>{formatDateTime(order.createdAt)}</span>
            </div>
            <div className="text-right">
              {order.tableNumber ? (
                <>
                  <span className="text-neutral-500">Table:</span>{" "}
                  <span className="font-bold">{order.tableNumber}</span>
                </>
              ) : order.customerName ? (
                <span className="font-bold">{order.customerName}</span>
              ) : (
                <span>Walk-in</span>
              )}
            </div>
          </div>

          <table className="w-full text-[11px]">
            <thead>
              <tr className="border-b border-neutral-300 text-neutral-600">
                <th className="py-1 text-left">Item</th>
                <th className="py-1 text-center">Qty</th>
                <th className="py-1 text-right">Price</th>
                <th className="py-1 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {order.items.map((it, idx) => (
                <tr key={it.id || idx}>
                  <td className="py-1.5 pr-2 font-sans font-semibold">
                    {it.itemName}
                  </td>
                  <td className="py-1.5 text-center">{it.quantity}</td>
                  <td className="py-1.5 text-right">{it.unitPrice.toFixed(2)}</td>
                  <td className="py-1.5 text-right font-bold">
                    {it.total.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-neutral-400 pt-3 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal, currency)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-neutral-700">
                <span>Discount</span>
                <span>-{formatCurrency(order.discount, currency)}</span>
              </div>
            )}
            {order.tax > 0 && (
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{formatCurrency(order.tax, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-black border-t border-neutral-400 pt-1.5 mt-1.5">
              <span>GRAND TOTAL</span>
              <span>{formatCurrency(order.total, currency)}</span>
            </div>

            <div className="pt-2 text-[10px] text-neutral-700 space-y-0.5">
              <div className="flex justify-between">
                <span>Payment Method:</span>
                <span className="font-bold">
                  {PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}
                </span>
              </div>
              {order.paymentMethod === "CASH" &&
                (order.cashTendered ?? 0) > 0 && (
                  <>
                    <div className="flex justify-between">
                      <span>Cash Tendered:</span>
                      <span>
                        {formatCurrency(order.cashTendered ?? 0, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Change Returned:</span>
                      <span>
                        {formatCurrency(order.changeAmount ?? 0, currency)}
                      </span>
                    </div>
                  </>
                )}
              {order.paymentMethod === "SPLIT" && (
                <>
                  <div className="flex justify-between">
                    <span>Cash Paid:</span>
                    <span>
                      {formatCurrency(order.cashAmount ?? 0, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Card Paid:</span>
                    <span>
                      {formatCurrency(order.cardAmount ?? 0, currency)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="text-center border-t border-dashed border-neutral-400 pt-3 text-[10px] text-neutral-600">
            Thank you for dining with Wateen Restaurant!
          </div>
        </div>
      </div>
    </div>
  );
}
