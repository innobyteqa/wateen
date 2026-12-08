# Wateen Restaurant ERP — Initial Development Prompt

Copy and paste the prompt below when opening `/Users/techtabaq/Documents/Project/Wateen/erp` to build out all features:

---

Build the complete **Wateen Restaurant ERP** application inside this Next.js 16 + TypeScript + Tailwind CSS v4 + Prisma (PostgreSQL) project.

### Design & Visual System (Strictly Preserve)
Keep the existing dark ERP design already set up in `app/globals.css`, `app/erp/layout.tsx`, `components/erp/ErpHeader.tsx`, and `components/erp/ErpSidebar.tsx`:
- Outer shell `#101010`, sidebar `#141414`, main canvas `#171717`, header `#181818`, cards `#1c1c1c`, elevated panels `#202020` / `#242424`, borders `#2a2a2a` / `#262626`.
- Primary signature accent: warm cream/gold `#faedcd` (hover `#ebd59f`, dark text `#1c1c1c` on gold buttons/active nav pills).
- Status accents: `emerald-400` for sales/profit/paid, `red-400` for expenses/losses/unpaid, `amber-400` for purchases/pending.
- Use `font-mono` for currency amounts, bill numbers, dates, and KPI metrics, and support clean `window.print()` views for bills and reports.

### Database & Seed (`prisma/schema.prisma`)
Review and extend `prisma/schema.prisma` as needed, push to PostgreSQL, and create `prisma/seed.ts` with realistic restaurant starter data for Wateen:
- Default branch (`Wateen Main Kitchen & Dine-In`, code `WTN-01`, currency `QAR`).
- Sample Menu Categories & Subcategories:
  - **Bread** (Subcategories: *Tandoori Breads*, *Flatbreads & Paratha*)
  - **Soup** (Subcategories: *Creamy Soups*, *Clear & Broth Soups*)
  - **Starters** (Subcategories: *Veg Starters*, *Non-Veg Starters*, *Grill & Kebab*)
  - **Curry** (Subcategories: *Veg Curries*, *Chicken Curries*, *Mutton & Beef Curries*, *Seafood*)
  - **Rice & Biryani**, **Beverages**, **Desserts**
- Sample menu items across those categories/subcategories with selling price and optional food cost price.
- Sample suppliers (e.g., Fresh Vegetable Market, Al-Noor Meat & Poultry, Spice & Dry Goods Wholesale).

### Core Features & Modules to Build

1. **Menu Categories, Subcategories & Menu Items (`/erp/menu/categories`, `/erp/menu/items`, `/api/erp/menu/...`)**
   - Full CRUD for **Categories** (e.g. Bread, Soup, Starters, Curry) with sort order and active toggle.
   - Full CRUD for **Subcategories** linked to a parent Category.
   - Full CRUD for **Menu Items** linked to a Category and Subcategory, including price, estimated cost price, veg/non-veg indicator, SKU, description, and availability toggle.
   - Clean search, category/subcategory filter pills, and modal/drawer forms matching the `#202020` modal design.

2. **Shop Purchases & Bills (`/erp/purchases`, `/erp/suppliers`, `/api/erp/purchases/...`)**
   - Record every shop purchase (vegetables, fruits, meat & poultry, dairy, groceries & spices, packaging, etc.).
   - Purchase Bill entry form supporting:
     - **Bill Number** (manual vendor bill # or auto-generated), **Bill Date**, **Supplier** (select existing or quick-add vendor name), **Category** (Vegetables, Meat, Spices, etc.).
     - **Multi-line Purchase Items** (item name e.g. Tomatoes, Onions, Cooking Oil; quantity; unit like `kg`, `g`, `ltr`, `pcs`, `box`; unit price; auto-calculated line total).
     - Option for quick single-total bill entry if itemized lines aren't needed, plus tax amount, payment method (`CASH`, `CARD`, `BANK_TRANSFER`), payment status (`PAID`, `UNPAID`, `PARTIAL`), notes, and optional bill receipt upload/attachment URL.
   - Filterable purchase history by date range, category, supplier, and payment status, with edit/delete and mark-as-paid actions.

3. **Daily Operational Expenses (`/erp/expenses`, `/api/erp/expenses/...`)**
   - Track non-purchase shop expenses such as Rent, Utilities (Electricity/Water), Gas/Fuel, Staff Salaries, Maintenance, Delivery Fees, and Misc.
   - CRUD form with date, category, amount, payment method, reference number, and notes.

4. **POS Billing & Orders (`/erp/pos`, `/erp/orders`, `/api/erp/orders/...`)**
   - Fast restaurant POS screen following the Ramillette POS layout:
     - Category tabs (*All, Bread, Soup, Starters, Curry, ...*) + Subcategory filter chips + instant search.
     - Order type selector (**Dine-In** with table number, **Takeaway**, **Delivery**).
     - Live cart/bill panel with quantity steppers, fixed or percentage discount, tax calculation, payment method (`CASH`, `CARD`, `SPLIT`), cash tendered & change calculation.
     - Printable thermal/A4 bill receipt modal.
   - Orders & Bills history page (`/erp/orders`) with search, date filters, order status updates, and reprint receipt.

5. **Reports, Expense & Profit Calculations (`/erp/reports`, `/erp/reports/profit-loss`, `/api/erp/reports/...`)**
   - **Time Range Tabs**: **Daily** (Today / specific date picker), **Weekly** (Last 7 days / current week), **Monthly** (Current month / month picker), plus **Custom Date Range**.
   - **Financial & Profit Calculations**:
     - **Total Sales Revenue** (broken down by Dine-In / Takeaway / Delivery and Cash / Card).
     - **Total Shop Purchases** (broken down by category: Vegetables, Meat, Spices, etc., and Paid vs Unpaid bills).
     - **Total Operational Expenses** (broken down by Rent, Utilities, Salaries, Gas, etc.).
     - **Total Outflow** = Purchases + Operational Expenses.
     - **Net Profit / Loss** = Total Sales − Total Outflow, plus **Profit Margin %**.
   - **Breakdown Tables & Visuals**:
     - Day-by-day summary table inside Weekly/Monthly views (Date | Sales | Purchases | Expenses | Net Profit).
     - Top-selling menu items & Category-wise sales breakdown (Bread vs Soup vs Starters vs Curry).
     - Printable Daily/Weekly/Monthly Financial & Shift Report (`window.print()`).

6. **Dashboard (`/erp`) & Staff Auth**
   - Wire `/erp` dashboard KPIs to live database queries for Today's Sales, Today's Purchases, Today's Expenses, Today's Net Profit, Recent Orders, Recent Purchase Bills, and Top Selling Dishes.
   - Implement simple, reliable staff login (`/login`) with `jose` JWT cookies and `bcryptjs` password hashing, plus branch & tax settings (`/erp/settings`).
