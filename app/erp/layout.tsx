import React from "react";
import { redirect } from "next/navigation";
import { ErpHeader } from "@/components/erp/ErpHeader";
import { ErpSidebar } from "@/components/erp/ErpSidebar";
import { getActiveBranch, getSessionUser } from "@/lib/auth";

export const metadata = {
  title: "Wateen Restaurant ERP & Billing",
  description:
    "Restaurant ERP for menu management, shop purchases & bills, expense tracking, and profit & loss reporting.",
};

export default async function ErpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }

  const branch = await getActiveBranch(session.branchId);

  return (
    <div className="min-h-screen bg-[#101010] text-[#eaeaea] flex flex-col font-sans selection:bg-[#faedcd] selection:text-[#1c1c1c] print:block print:min-h-0 print:bg-white print:text-black">
      <ErpHeader
        branchName={branch?.name ?? "Wateen Restaurant"}
        branchCode={branch?.code ?? "WTN-01"}
        currency={branch?.currency ?? "QAR"}
        userName={session.name}
        userRole={session.role}
        userCode={session.userCode}
        activeShiftNumber={branch?.activeShiftNumber ?? 1}
      />
      <div className="flex-1 flex overflow-hidden print:block print:overflow-visible">
        <div className="hidden md:block print:hidden">
          <ErpSidebar />
        </div>
        <main className="flex-1 overflow-y-auto bg-[#171717] min-w-0 print:overflow-visible print:bg-white">
          <div className="p-4 md:p-6 max-w-7xl mx-auto print:p-0 print:max-w-none">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
