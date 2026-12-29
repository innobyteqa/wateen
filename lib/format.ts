export function formatCurrency(
  value: number | string | null | undefined,
  currency = "QAR"
): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toInputDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const PURCHASE_CATEGORY_LABELS: Record<string, string> = {
  VEGETABLES: "Vegetables",
  FRUITS: "Fruits",
  MEAT_POULTRY: "Meat & Poultry",
  SEAFOOD: "Seafood",
  DAIRY: "Dairy",
  GROCERIES_SPICES: "Groceries & Spices",
  BAKERY_GRAINS: "Bakery & Grains",
  BEVERAGES: "Beverages",
  PACKAGING: "Packaging",
  CLEANING_SUPPLIES: "Cleaning Supplies",
  EQUIPMENT: "Equipment",
  OTHER: "Other",
};

export const PURCHASE_EXPENSE_TYPE_LABELS: Record<string, string> = {
  DAILY_PURCHASE: "Daily Purchase",
  EXTRA_EXPENSE: "Extra Expense",
  MONTHLY_EXPENSE: "Monthly Expense",
  SALARY: "Salary",
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  RENT: "Rent",
  UTILITIES: "Utilities",
  SALARIES: "Staff Salaries",
  GAS_FUEL: "Gas & Fuel",
  MAINTENANCE: "Maintenance",
  MARKETING: "Marketing",
  DELIVERY_FEES: "Delivery Fees",
  MISC: "Miscellaneous",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  FAWRAN: "Fawran",
  KEETA: "Keeta",
  BANK_TRANSFER: "Bank Transfer",
  ONLINE: "Online",
  SPLIT: "Split (Cash + Card)",
};

export const ORDER_TYPE_LABELS: Record<string, string> = {
  DINE_IN: "Dining",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  PREPARING: "Preparing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAID: "Paid",
  UNPAID: "Unpaid",
  PARTIAL: "Partial",
};

export const STAFF_ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  CASHIER: "Cashier",
  ACCOUNTANT: "Accountant",
};

export const DAYPART_LABELS: Record<string, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  EVENING_TEA: "Evening Tea",
  DINNER: "Dinner",
};

export const SALARY_TYPE_LABELS: Record<string, string> = {
  NORMAL_SALARY: "Normal Salary",
  ADVANCE: "Advance",
  LOAN: "Loan",
};

export const OTHER_INCOME_SOURCE_LABELS: Record<string, string> = {
  LOAN_REPAYMENT: "Loan Recovery / Repayment",
  SCRAP_SALE: "Scrap / Carton Sale",
  CATERING: "Catering Advance",
  REBATE: "Vendor Rebate",
  MISC: "Other / Misc",
};
