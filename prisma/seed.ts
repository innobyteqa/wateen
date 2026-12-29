import {
  PrismaClient,
  StaffRole,
  OrderType,
  OrderStatus,
  PaymentMethod,
  PurchaseCategory,
  ExpenseCategory,
  PaymentStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Wateen Restaurant ERP database...");

  // 1. Default Branch
  const branch = await prisma.branch.upsert({
    where: { code: "WTN-01" },
    update: {
      address: "Furoosiya Street, Muaither\nDoha - Qatar",
      phone: "66614470",
    },
    create: {
      code: "WTN-01",
      name: "Wateen Restaurant",
      currency: "QAR",
      taxRate: 0,
      address: "Furoosiya Street, Muaither\nDoha - Qatar",
      phone: "66614470",
      active: true,
    },
  });

  // 2. Staff Users (with individual User IDs)
  const usersData = [
    {
      email: "admin@wateen.qa",
      userCode: "ADM-001",
      name: "Wateen Admin",
      role: StaffRole.ADMIN,
      pass: "admin123",
    },
    {
      email: "manager@wateen.qa",
      userCode: "MGR-001",
      name: "Tariq Al-Mansoor",
      role: StaffRole.MANAGER,
      pass: "manager123",
    },
    {
      email: "cashier@wateen.qa",
      userCode: "CSH-001",
      name: "Sara Cashier",
      role: StaffRole.CASHIER,
      pass: "cashier123",
    },
    {
      email: "cashier2@wateen.qa",
      userCode: "CSH-002",
      name: "Nabil Cashier",
      role: StaffRole.CASHIER,
      pass: "cashier123",
    },
    {
      email: "accountant@wateen.qa",
      userCode: "ACC-001",
      name: "Khalid Accountant",
      role: StaffRole.ACCOUNTANT,
      pass: "accountant123",
    },
  ];

  for (const u of usersData) {
    const passwordHash = await bcrypt.hash(u.pass, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        userCode: u.userCode,
        role: u.role,
        branchId: branch.id,
        active: true,
      },
      create: {
        email: u.email,
        userCode: u.userCode,
        name: u.name,
        role: u.role,
        passwordHash,
        branchId: branch.id,
        active: true,
      },
    });
  }

  // Ensure at least one open shift session exists
  const shiftCount = await prisma.shiftSession.count();
  if (shiftCount === 0) {
    await prisma.shiftSession.create({
      data: {
        shiftNumber: 1,
        status: "OPEN",
        openingCash: 0,
        openedByUserCode: "ADM-001",
        notes: "Initial Shift 1",
        branchId: branch.id,
      },
    });
  }

  // Seed default staff payroll profiles if empty
  const staffProfileCount = await prisma.staffProfile.count();
  if (staffProfileCount === 0) {
    await prisma.staffProfile.createMany({
      data: [
        {
          name: "Rahim",
          phone: "+974 5511 2201",
          designation: "Senior Grill & Biryani Chef",
          monthlySalary: 3200,
          branchId: branch.id,
        },
        {
          name: "Imran",
          phone: "+974 5544 3310",
          designation: "Delivery Driver",
          monthlySalary: 2200,
          branchId: branch.id,
        },
        {
          name: "Nabil",
          phone: "+974 5577 8892",
          designation: "Delivery Driver",
          monthlySalary: 2200,
          branchId: branch.id,
        },
        {
          name: "Sara Cashier",
          phone: "+974 5590 1122",
          designation: "Front Counter Cashier",
          monthlySalary: 2600,
          branchId: branch.id,
        },
      ],
    });
  }

  // 3. Menu Categories & Subcategories (only if menu is completely empty)
  const existingCatCount = await prisma.menuCategory.count();
  const categoryMap: Record<string, string> = {};
  const subcategoryMap: Record<string, string> = {};
  const menuItemMap: Record<string, { id: string; name: string; price: number }> = {};

  if (existingCatCount === 0) {
  const categoriesConfig = [
    {
      name: "Bread",
      slug: "bread",
      description: "Freshly baked tandoori breads, naans, and parathas",
      sortOrder: 1,
      subcategories: [
        { name: "Tandoori Breads", slug: "tandoori-breads", sortOrder: 1 },
        { name: "Flatbreads & Paratha", slug: "flatbreads-paratha", sortOrder: 2 },
      ],
    },
    {
      name: "Soup",
      slug: "soup",
      description: "Warm aromatic soups and broths",
      sortOrder: 2,
      subcategories: [
        { name: "Creamy Soups", slug: "creamy-soups", sortOrder: 1 },
        { name: "Clear & Broth Soups", slug: "clear-broth-soups", sortOrder: 2 },
      ],
    },
    {
      name: "Starters",
      slug: "starters",
      description: "Appetizers, kebabs, and charcoal grill starters",
      sortOrder: 3,
      subcategories: [
        { name: "Veg Starters", slug: "veg-starters", sortOrder: 1 },
        { name: "Non-Veg Starters", slug: "non-veg-starters", sortOrder: 2 },
        { name: "Grill & Kebab", slug: "grill-kebab", sortOrder: 3 },
      ],
    },
    {
      name: "Curry",
      slug: "curry",
      description: "Signature slow-cooked curries and masalas",
      sortOrder: 4,
      subcategories: [
        { name: "Veg Curries", slug: "veg-curries", sortOrder: 1 },
        { name: "Chicken Curries", slug: "chicken-curries", sortOrder: 2 },
        { name: "Mutton & Beef Curries", slug: "mutton-beef-curries", sortOrder: 3 },
        { name: "Seafood", slug: "seafood", sortOrder: 4 },
      ],
    },
    {
      name: "Rice & Biryani",
      slug: "rice-biryani",
      description: "Fragrant basmati biryanis and pulao",
      sortOrder: 5,
      subcategories: [
        { name: "Dum Biryani", slug: "dum-biryani", sortOrder: 1 },
        { name: "Steamed & Pulao", slug: "steamed-pulao", sortOrder: 2 },
      ],
    },
    {
      name: "Beverages",
      slug: "beverages",
      description: "Fresh juices, lassi, soft drinks, and karak chai",
      sortOrder: 6,
      subcategories: [
        { name: "Fresh Juices & Lassi", slug: "fresh-juices-lassi", sortOrder: 1 },
        { name: "Hot Drinks", slug: "hot-drinks", sortOrder: 2 },
      ],
    },
    {
      name: "Desserts",
      slug: "desserts",
      description: "Traditional sweets and chilled desserts",
      sortOrder: 7,
      subcategories: [
        { name: "Traditional Sweets", slug: "traditional-sweets", sortOrder: 1 },
        { name: "Cold Desserts", slug: "cold-desserts", sortOrder: 2 },
      ],
    },
  ];

  const categoryMap: Record<string, string> = {};
  const subcategoryMap: Record<string, string> = {};

  for (const cat of categoriesConfig) {
    const savedCat = await prisma.menuCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, sortOrder: cat.sortOrder },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
    });
    categoryMap[cat.slug] = savedCat.id;

    for (const sub of cat.subcategories) {
      const savedSub = await prisma.menuSubcategory.upsert({
        where: { categoryId_slug: { categoryId: savedCat.id, slug: sub.slug } },
        update: { name: sub.name, sortOrder: sub.sortOrder },
        create: {
          name: sub.name,
          slug: sub.slug,
          sortOrder: sub.sortOrder,
          categoryId: savedCat.id,
          isActive: true,
        },
      });
      subcategoryMap[`${cat.slug}/${sub.slug}`] = savedSub.id;
    }
  }

  // 4. Menu Items
  const menuItemsData = [
    // Bread
    { sku: "BRD-001", name: "Butter Naan", cat: "bread", sub: "tandoori-breads", price: 6, cost: 1.5, isVeg: true, desc: "Soft clay-oven naan brushed with melted butter" },
    { sku: "BRD-002", name: "Garlic Naan", cat: "bread", sub: "tandoori-breads", price: 8, cost: 2.0, isVeg: true, desc: "Tandoori naan topped with roasted garlic and coriander" },
    { sku: "BRD-003", name: "Tandoori Roti", cat: "bread", sub: "tandoori-breads", price: 4, cost: 1.0, isVeg: true, desc: "Whole wheat flatbread baked in charcoal tandoor" },
    { sku: "BRD-004", name: "Laccha Paratha", cat: "bread", sub: "flatbreads-paratha", price: 7, cost: 1.8, isVeg: true, desc: "Flaky multi-layered crispy griddle paratha" },
    { sku: "BRD-005", name: "Cheese Stuffed Naan", cat: "bread", sub: "tandoori-breads", price: 12, cost: 3.5, isVeg: true, desc: "Warm naan stuffed with mozzarella & cheddar blend" },

    // Soup
    { sku: "SOP-001", name: "Cream of Mushroom Soup", cat: "soup", sub: "creamy-soups", price: 18, cost: 5.0, isVeg: true, desc: "Velvety button mushroom soup with herb croutons" },
    { sku: "SOP-002", name: "Lentil Shorba", cat: "soup", sub: "creamy-soups", price: 16, cost: 4.0, isVeg: true, desc: "Traditional spiced red lentil soup with lemon wedge" },
    { sku: "SOP-003", name: "Hot & Sour Chicken Soup", cat: "soup", sub: "clear-broth-soups", price: 20, cost: 6.0, isVeg: false, desc: "Rich chicken broth with shredded chicken & pepper" },
    { sku: "SOP-004", name: "Sweet Corn Veg Soup", cat: "soup", sub: "clear-broth-soups", price: 16, cost: 4.2, isVeg: true, desc: "Comforting sweet corn soup with garden vegetables" },

    // Starters
    { sku: "STR-001", name: "Crispy Paneer Tikka", cat: "starters", sub: "veg-starters", price: 28, cost: 9.0, isVeg: true, desc: "Charcoal-grilled cottage cheese cubes in spiced yogurt" },
    { sku: "STR-002", name: "Vegetable Samosa (3 pcs)", cat: "starters", sub: "veg-starters", price: 14, cost: 3.5, isVeg: true, desc: "Golden pastry parcels filled with spiced potato & peas" },
    { sku: "STR-003", name: "Chicken 65", cat: "starters", sub: "non-veg-starters", price: 32, cost: 11.0, isVeg: false, desc: "Crispy fried spiced boneless chicken with curry leaves" },
    { sku: "STR-004", name: "Wateen Mixed Grill Platter", cat: "starters", sub: "grill-kebab", price: 68, cost: 26.0, isVeg: false, desc: "Assorted chicken tikka, lamb seekh kebab & shish tawook" },
    { sku: "STR-005", name: "Lamb Seekh Kebab", cat: "starters", sub: "grill-kebab", price: 38, cost: 14.5, isVeg: false, desc: "Minced spiced lamb skewers grilled over charcoal" },

    // Curry
    { sku: "CRY-001", name: "Paneer Butter Masala", cat: "curry", sub: "veg-curries", price: 34, cost: 11.0, isVeg: true, desc: "Cottage cheese simmered in creamy tomato cashew gravy" },
    { sku: "CRY-002", name: "Dal Tadka", cat: "curry", sub: "veg-curries", price: 24, cost: 6.5, isVeg: true, desc: "Yellow lentils tempered with cumin, garlic & ghee" },
    { sku: "CRY-003", name: "Butter Chicken", cat: "curry", sub: "chicken-curries", price: 42, cost: 14.0, isVeg: false, desc: "Tender tandoori chicken in rich makhani tomato gravy" },
    { sku: "CRY-004", name: "Chicken Tikka Masala", cat: "curry", sub: "chicken-curries", price: 44, cost: 14.5, isVeg: false, desc: "Roasted chicken chunks in spiced onion-tomato masala" },
    { sku: "CRY-005", name: "Mutton Rogan Josh", cat: "curry", sub: "mutton-beef-curries", price: 52, cost: 20.0, isVeg: false, desc: "Slow-braised Kashmiri lamb curry with aromatic spices" },
    { sku: "CRY-006", name: "Hammour Masala Curry", cat: "curry", sub: "seafood", price: 56, cost: 22.0, isVeg: false, desc: "Local Gulf hammour fillet in coastal coconut masala" },

    // Rice & Biryani
    { sku: "RIC-001", name: "Hyderabadi Chicken Biryani", cat: "rice-biryani", sub: "dum-biryani", price: 38, cost: 13.0, isVeg: false, desc: "Saffron basmati rice layered with spiced chicken & raita" },
    { sku: "RIC-002", name: "Mutton Dum Biryani", cat: "rice-biryani", sub: "dum-biryani", price: 48, cost: 18.5, isVeg: false, desc: "Slow-sealed basmati biryani with tender lamb pieces" },
    { sku: "RIC-003", name: "Jeera Basmati Rice", cat: "rice-biryani", sub: "steamed-pulao", price: 14, cost: 3.5, isVeg: true, desc: "Fluffy basmati rice tempered with roasted cumin seeds" },

    // Beverages
    { sku: "BEV-001", name: "Mango Lassi", cat: "beverages", sub: "fresh-juices-lassi", price: 16, cost: 4.5, isVeg: true, desc: "Chilled whipped yogurt blended with Alphonso mango" },
    { sku: "BEV-002", name: "Fresh Mint Lemonade", cat: "beverages", sub: "fresh-juices-lassi", price: 14, cost: 3.0, isVeg: true, desc: "Crushed garden mint with freshly squeezed lemon" },
    { sku: "BEV-003", name: "Wateen Karak Chai", cat: "beverages", sub: "hot-drinks", price: 6, cost: 1.2, isVeg: true, desc: "Cardamom-infused evaporated milk black tea" },

    // Desserts
    { sku: "DES-001", name: "Warm Gulab Jamun (2 pcs)", cat: "desserts", sub: "traditional-sweets", price: 15, cost: 4.0, isVeg: true, desc: "Golden milk dumplings soaked in rose-cardamom syrup" },
    { sku: "DES-002", name: "Saffron Kunafa", cat: "desserts", sub: "traditional-sweets", price: 24, cost: 8.0, isVeg: true, desc: "Crispy kataifi pastry with sweet cheese & pistachio" },
    { sku: "DES-003", name: "Pistachio Kulfi", cat: "desserts", sub: "cold-desserts", price: 16, cost: 4.5, isVeg: true, desc: "Traditional dense saffron & pistachio milk ice cream" },
  ];

  const menuItemMap: Record<string, { id: string; name: string; price: number }> = {};
  for (const item of menuItemsData) {
    const saved = await prisma.menuItem.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        price: item.price,
        costPrice: item.cost,
        isVeg: item.isVeg,
        description: item.desc,
        categoryId: categoryMap[item.cat],
        subcategoryId: subcategoryMap[`${item.cat}/${item.sub}`],
      },
      create: {
        sku: item.sku,
        name: item.name,
        price: item.price,
        costPrice: item.cost,
        isVeg: item.isVeg,
        description: item.desc,
        isAvailable: true,
        categoryId: categoryMap[item.cat],
        subcategoryId: subcategoryMap[`${item.cat}/${item.sub}`],
      },
    });
    menuItemMap[item.sku] = { id: saved.id, name: saved.name, price: item.price };
  }
  } // end if existingCatCount === 0

  // 5. Suppliers
  const existingSuppliers = await prisma.supplier.findMany();
  const supplierByName: Record<string, string> = {};
  for (const s of existingSuppliers) {
    supplierByName[s.name] = s.id;
  }

  const suppliersData = [
    {
      name: "Fresh Vegetable Market",
      company: "Al-Sailiya Central Produce Co.",
      phone: "+974 5510 2234",
      email: "orders@sailiyaproduce.qa",
      address: "Central Market Stall 18, Doha",
      notes: "Daily morning delivery at 6:30 AM",
    },
    {
      name: "Al-Noor Meat & Poultry",
      company: "Al-Noor Halal Meats WLL",
      phone: "+974 5544 9012",
      email: "sales@alnoormeats.qa",
      address: "Industrial Area Street 14, Doha",
      notes: "Fresh chilled lamb & chicken cuts",
    },
    {
      name: "Spice & Dry Goods Wholesale",
      company: "Gulf Heritage Spices",
      phone: "+974 4467 3310",
      email: "billing@gulfspices.qa",
      address: "Souq Waqif Wholesale Annex",
      notes: "Basmati rice, cooking oil, whole spices",
    },
    {
      name: "Gulf Dairy & Bakery Supplies",
      company: "Doha Dairy Distribution",
      phone: "+974 5588 1209",
      email: "supply@dohadairy.qa",
      address: "Salwa Road Warehouse 7",
      notes: "Milk, butter, cream, paneer & yogurt",
    },
    {
      name: "Doha Packaging & Disposables",
      company: "Q-Pack Solutions",
      phone: "+974 4490 7781",
      email: "sales@qpack.qa",
      address: "Birkat Al Awamer Logistics Park",
      notes: "Takeaway containers, foil, bags & napkins",
    },
  ];

  for (const s of suppliersData) {
    if (!supplierByName[s.name]) {
      const created = await prisma.supplier.create({ data: s });
      supplierByName[s.name] = created.id;
    }
  }

  // 6. Seed Purchase Bills, Expenses, and Orders only if none exist yet
  const purchaseCount = await prisma.purchaseBill.count();
  const now = new Date();
  const daysAgo = (d: number, hour = 10) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt;
  };

  if (purchaseCount === 0) {
    const bills = [
      {
        billNumber: "PUR-2026-0101",
        billDate: daysAgo(0, 8),
        category: PurchaseCategory.VEGETABLES,
        supplierId: supplierByName["Fresh Vegetable Market"],
        supplierName: "Fresh Vegetable Market",
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: PaymentMethod.CASH,
        taxAmount: 0,
        notes: "Daily fresh kitchen produce",
        items: [
          { itemName: "Tomatoes (Red)", quantity: 25, unit: "kg", unitPrice: 4.5 },
          { itemName: "Red Onions", quantity: 30, unit: "kg", unitPrice: 3.0 },
          { itemName: "Fresh Coriander & Mint", quantity: 10, unit: "pcs", unitPrice: 2.5 },
          { itemName: "Green Chillies & Ginger", quantity: 5, unit: "kg", unitPrice: 12.0 },
        ],
      },
      {
        billNumber: "PUR-2026-0102",
        billDate: daysAgo(0, 9),
        category: PurchaseCategory.MEAT_POULTRY,
        supplierId: supplierByName["Al-Noor Meat & Poultry"],
        supplierName: "Al-Noor Meat & Poultry",
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        taxAmount: 0,
        notes: "Fresh boneless chicken & mutton shoulder",
        items: [
          { itemName: "Boneless Chicken Breast", quantity: 20, unit: "kg", unitPrice: 22.0 },
          { itemName: "Fresh Mutton Bone-In", quantity: 12, unit: "kg", unitPrice: 42.0 },
        ],
      },
      {
        billNumber: "PUR-2026-0103",
        billDate: daysAgo(2, 11),
        category: PurchaseCategory.GROCERIES_SPICES,
        supplierId: supplierByName["Spice & Dry Goods Wholesale"],
        supplierName: "Spice & Dry Goods Wholesale",
        paymentStatus: PaymentStatus.UNPAID,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        taxAmount: 0,
        notes: "Weekly dry store restock — net 7 days",
        items: [
          { itemName: "Aged Basmati Rice (20kg bag)", quantity: 4, unit: "box", unitPrice: 135.0 },
          { itemName: "Sunflower Cooking Oil (18L)", quantity: 3, unit: "ltr", unitPrice: 110.0 },
          { itemName: "Whole Garam Masala & Saffron", quantity: 2, unit: "kg", unitPrice: 95.0 },
        ],
      },
      {
        billNumber: "PUR-2026-0104",
        billDate: daysAgo(3, 9),
        category: PurchaseCategory.DAIRY,
        supplierId: supplierByName["Gulf Dairy & Bakery Supplies"],
        supplierName: "Gulf Dairy & Bakery Supplies",
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: PaymentMethod.CARD,
        taxAmount: 0,
        notes: "Cooking cream, butter & fresh paneer",
        items: [
          { itemName: "Fresh Paneer Block", quantity: 10, unit: "kg", unitPrice: 26.0 },
          { itemName: "Unsalted Cooking Butter", quantity: 8, unit: "kg", unitPrice: 28.0 },
          { itemName: "Heavy Cooking Cream", quantity: 12, unit: "ltr", unitPrice: 16.0 },
        ],
      },
      {
        billNumber: "PUR-2026-0105",
        billDate: daysAgo(5, 14),
        category: PurchaseCategory.PACKAGING,
        supplierId: supplierByName["Doha Packaging & Disposables"],
        supplierName: "Doha Packaging & Disposables",
        paymentStatus: PaymentStatus.PAID,
        paymentMethod: PaymentMethod.CASH,
        taxAmount: 0,
        notes: "Takeaway biryani & curry containers",
        items: [
          { itemName: "Microwave Food Containers (750ml)", quantity: 5, unit: "box", unitPrice: 65.0 },
          { itemName: "Paper Carry Bags (Wateen Print)", quantity: 3, unit: "box", unitPrice: 55.0 },
        ],
      },
    ];

    for (const bill of bills) {
      const itemsWithTotal = bill.items.map((it) => ({
        ...it,
        totalPrice: Number((it.quantity * it.unitPrice).toFixed(2)),
      }));
      const subtotal = itemsWithTotal.reduce((acc, it) => acc + it.totalPrice, 0);
      const totalAmount = subtotal + bill.taxAmount;
      await prisma.purchaseBill.create({
        data: {
          billNumber: bill.billNumber,
          billDate: bill.billDate,
          category: bill.category,
          supplierId: bill.supplierId,
          supplierName: bill.supplierName,
          branchId: branch.id,
          subtotal,
          taxAmount: bill.taxAmount,
          totalAmount,
          paymentStatus: bill.paymentStatus,
          paymentMethod: bill.paymentMethod,
          notes: bill.notes,
          items: { create: itemsWithTotal },
        },
      });
    }
  }

  const expenseCount = await prisma.expense.count();
  if (expenseCount === 0) {
    await prisma.expense.createMany({
      data: [
        {
          title: "LPG Cooking Gas Cylinders Refill (4x)",
          category: ExpenseCategory.GAS_FUEL,
          amount: 160,
          expenseDate: daysAgo(0, 10),
          paymentMethod: PaymentMethod.CASH,
          referenceNo: "GAS-441",
          notes: "Tandoor & main range cylinders",
          branchId: branch.id,
        },
        {
          title: "Delivery Rider Fuel Allowance",
          category: ExpenseCategory.DELIVERY_FEES,
          amount: 85,
          expenseDate: daysAgo(0, 13),
          paymentMethod: PaymentMethod.CASH,
          referenceNo: "DEL-109",
          notes: "Afternoon shift delivery bikes",
          branchId: branch.id,
        },
        {
          title: "Kahramaa Electricity & Water Bill",
          category: ExpenseCategory.UTILITIES,
          amount: 1450,
          expenseDate: daysAgo(4, 12),
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          referenceNo: "KAH-2026-12",
          notes: "Monthly kitchen & dining AC utility",
          branchId: branch.id,
        },
        {
          title: "Tandoor Exhaust Hood Deep Cleaning",
          category: ExpenseCategory.MAINTENANCE,
          amount: 350,
          expenseDate: daysAgo(2, 16),
          paymentMethod: PaymentMethod.CARD,
          referenceNo: "MNT-882",
          notes: "Scheduled kitchen hygiene service",
          branchId: branch.id,
        },
      ],
    });
  }

  const orderCount = await prisma.order.count();
  if (orderCount === 0 && Object.keys(menuItemMap).length > 0) {
    const sampleOrders = [
      {
        orderNumber: "WTN-1001",
        orderType: OrderType.DINE_IN,
        tableNumber: "T-04",
        paymentMethod: PaymentMethod.CARD,
        createdAt: daysAgo(0, 12),
        discount: 0,
        lines: [
          { sku: "CRY-003", qty: 2 },
          { sku: "BRD-002", qty: 3 },
          { sku: "RIC-001", qty: 1 },
          { sku: "BEV-001", qty: 2 },
        ],
      },
      {
        orderNumber: "WTN-1002",
        orderType: OrderType.TAKEAWAY,
        customerName: "Hassan Al-Kuwari",
        customerPhone: "+974 5512 4401",
        paymentMethod: PaymentMethod.CASH,
        createdAt: daysAgo(0, 13),
        discount: 10,
        lines: [
          { sku: "STR-004", qty: 1 },
          { sku: "BRD-001", qty: 4 },
          { sku: "CRY-005", qty: 1 },
          { sku: "DES-002", qty: 2 },
        ],
      },
      {
        orderNumber: "WTN-1003",
        orderType: OrderType.DELIVERY,
        customerName: "Nadia Mohammed",
        customerPhone: "+974 6621 9980",
        paymentMethod: PaymentMethod.ONLINE,
        createdAt: daysAgo(0, 15),
        discount: 0,
        lines: [
          { sku: "RIC-002", qty: 2 },
          { sku: "CRY-001", qty: 1 },
          { sku: "BRD-002", qty: 2 },
          { sku: "BEV-002", qty: 2 },
        ],
      },
      {
        orderNumber: "WTN-0998",
        orderType: OrderType.DINE_IN,
        tableNumber: "T-02",
        paymentMethod: PaymentMethod.CASH,
        createdAt: daysAgo(1, 20),
        discount: 0,
        lines: [
          { sku: "SOP-003", qty: 2 },
          { sku: "STR-003", qty: 1 },
          { sku: "CRY-004", qty: 2 },
          { sku: "BRD-004", qty: 4 },
        ],
      },
      {
        orderNumber: "WTN-0997",
        orderType: OrderType.DINE_IN,
        tableNumber: "T-07",
        paymentMethod: PaymentMethod.CARD,
        createdAt: daysAgo(2, 19),
        discount: 15,
        lines: [
          { sku: "CRY-006", qty: 1 },
          { sku: "RIC-001", qty: 2 },
          { sku: "STR-001", qty: 2 },
          { sku: "BRD-005", qty: 2 },
          { sku: "DES-001", qty: 3 },
        ],
      },
      {
        orderNumber: "WTN-0996",
        orderType: OrderType.TAKEAWAY,
        customerName: "Faisal Rashid",
        paymentMethod: PaymentMethod.CARD,
        createdAt: daysAgo(3, 21),
        discount: 0,
        lines: [
          { sku: "RIC-001", qty: 3 },
          { sku: "CRY-003", qty: 2 },
          { sku: "BRD-001", qty: 6 },
          { sku: "BEV-003", qty: 4 },
        ],
      },
    ];

    for (const o of sampleOrders) {
      const orderItems = o.lines.map((line) => {
        const item = menuItemMap[line.sku];
        return {
          menuItemId: item.id,
          itemName: item.name,
          quantity: line.qty,
          unitPrice: item.price,
          total: Number((item.price * line.qty).toFixed(2)),
        };
      });
      const subtotal = orderItems.reduce((sum, i) => sum + i.total, 0);
      const total = Math.max(0, subtotal - o.discount);
      await prisma.order.create({
        data: {
          orderNumber: o.orderNumber,
          orderType: o.orderType,
          tableNumber: o.tableNumber,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          status: OrderStatus.COMPLETED,
          paymentMethod: o.paymentMethod,
          subtotal,
          discount: o.discount,
          tax: 0,
          total,
          cashTendered: o.paymentMethod === PaymentMethod.CASH ? total : 0,
          changeAmount: 0,
          cashAmount: o.paymentMethod === PaymentMethod.CASH ? total : 0,
          cardAmount: o.paymentMethod === PaymentMethod.CARD ? total : 0,
          branchId: branch.id,
          createdAt: o.createdAt,
          items: { create: orderItems },
        },
      });
    }
  }

  console.log("Wateen Restaurant ERP seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
