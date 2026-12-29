import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import prisma from "@/lib/db/prisma";
import { requireApiSession } from "@/lib/auth";
import { resolveReportBounds } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireApiSession();
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const period = sp.get("period") || "monthly"; // weekly | monthly | custom | all
  const mode = sp.get("mode") || "zip"; // stats | zip

  let whereBillDate: { gte?: Date; lte?: Date } | undefined;
  let fileTag = "all";

  if (period !== "all") {
    const bounds = resolveReportBounds({
      range: period === "weekly" ? "weekly" : period === "custom" ? "custom" : "monthly",
      date: sp.get("date"),
      month: sp.get("month"),
      from: sp.get("from"),
      to: sp.get("to"),
    });
    whereBillDate = { gte: bounds.start, lte: bounds.end };
    fileTag =
      period === "monthly"
        ? sp.get("month") || new Date().toISOString().slice(0, 7)
        : bounds.start.toISOString().slice(0, 10);
  }

  const images = await prisma.purchaseBillImage.findMany({
    where: whereBillDate ? { purchaseBill: { billDate: whereBillDate } } : undefined,
    include: {
      purchaseBill: {
        select: { billNumber: true, billDate: true, supplierName: true },
      },
    },
    orderBy: [{ purchaseBill: { billDate: "asc" } }, { pageOrder: "asc" }],
  });

  if (mode === "stats") {
    const totalBytes = images.reduce((sum, img) => sum + (img.sizeBytes || 0), 0);
    return NextResponse.json({
      imageCount: images.length,
      billCount: new Set(images.map((i) => i.purchaseBillId)).size,
      totalBytes,
    });
  }

  if (images.length === 0) {
    return NextResponse.json(
      { error: "No bill photos found for the selected period." },
      { status: 404 }
    );
  }

  const zip = new JSZip();
  for (const img of images) {
    const datePrefix = img.purchaseBill.billDate.toISOString().slice(0, 10);
    const safeBill = img.purchaseBill.billNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
    const ext = img.mimeType.includes("png") ? "png" : "jpg";
    const fileName = `${datePrefix}_${safeBill}_page${img.pageOrder}.${ext}`;

    const base64Part = img.imageData.includes(",")
      ? img.imageData.split(",")[1]
      : img.imageData;
    zip.file(fileName, base64Part, { base64: true });
  }

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="wateen-bill-photos-${fileTag}.zip"`,
    },
  });
}
