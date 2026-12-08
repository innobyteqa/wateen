import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface KeetaCategory {
  name: string;
  itemCount: number;
}

interface KeetaItem {
  categoryName: string;
  name: string;
  price: number;
  isAvailable: boolean;
  imageUrl?: string | null;
  localImageUrl?: string | null;
  description?: string | null;
}

interface KeetaMenuFile {
  store: {
    shopName: string;
    shopId: number;
    currency: string;
  };
  categories: KeetaCategory[];
  items: KeetaItem[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function inferIsVeg(categoryName: string, itemName: string): boolean {
  const cat = categoryName.toLowerCase();
  const name = itemName.toLowerCase();

  const nonVegKeywords = [
    "chicken",
    "beef",
    "mutton",
    "meat",
    "erachi",
    "fish",
    "prawn",
    "shrimp",
    "egg",
    "keema",
    "shawarma",
    "tikka",
    "zinker",
    "burger",
    "nugget",
    "popcorn",
    "broasted",
    "charcoal",
    "majboos",
    "wings",
    "sherry",
    "kids meal",
    "mixed",
  ];
  if (nonVegKeywords.some((kw) => name.includes(kw))) {
    return false;
  }

  const vegCategories = [
    "veg specials",
    "salads",
    "desserts",
    "milkshakes",
    "hot beverages",
    "fresh juices",
  ];
  if (vegCategories.includes(cat)) return true;

  const vegKeywords = [
    "veg",
    "paneer",
    "mushroom",
    "falafel",
    "samosa",
    "fries",
    "potato",
    "onion ring",
    "dosa",
    "ghee roast",
    "poori",
    "idly",
    "vada",
    "vellappam",
    "puttu",
    "chappati",
    "porotta",
    "idiyappam",
    "ghee rice",
    "pasta",
  ];
  return vegKeywords.some((kw) => name.includes(kw));
}

async function main() {
  const jsonPath = path.join(process.cwd(), "prisma", "keeta-menu.json");
  const raw = fs.readFileSync(jsonPath, "utf8");
  const data = JSON.parse(raw) as KeetaMenuFile;

  console.log(
    `Importing ${data.categories.length} categories and ${data.items.length} items from Keeta (${data.store.shopName})...`
  );

  // Remove starter demo menu items & categories while preserving existing Orders (onDelete: SetNull)
  await prisma.menuItem.deleteMany({});
  await prisma.menuSubcategory.deleteMany({});
  await prisma.menuCategory.deleteMany({});

  const categoryIdByName = new Map<string, string>();
  const usedSlugs = new Set<string>();

  for (let i = 0; i < data.categories.length; i++) {
    const cat = data.categories[i];
    let slug = slugify(cat.name) || `category-${i + 1}`;
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${i + 1}`;
    }
    usedSlugs.add(slug);

    const createdCat = await prisma.menuCategory.create({
      data: {
        name: cat.name.trim(),
        slug,
        description: `Imported from Keeta (${cat.itemCount} items)`,
        sortOrder: i + 1,
        isActive: true,
      },
    });
    categoryIdByName.set(cat.name.trim(), createdCat.id);
  }

  const itemsToCreate: Array<{
    name: string;
    sku: string;
    description: string | null;
    imageUrl: string | null;
    price: number;
    costPrice: number;
    isVeg: boolean;
    isAvailable: boolean;
    categoryId: string;
    subcategoryId: null;
  }> = [];

  for (let i = 0; i < data.items.length; i++) {
    const item = data.items[i];
    const catName = item.categoryName.trim();
    let categoryId = categoryIdByName.get(catName);

    if (!categoryId) {
      const slug = slugify(catName) || `cat-${i + 1}`;
      const fallbackCat = await prisma.menuCategory.create({
        data: {
          name: catName,
          slug,
          sortOrder: categoryIdByName.size + 1,
          isActive: true,
        },
      });
      categoryId = fallbackCat.id;
      categoryIdByName.set(catName, categoryId);
    }

    const sku = `KT-${String(i + 1).padStart(3, "0")}`;
    const imageUrl = item.localImageUrl || item.imageUrl?.trim() || null;

    itemsToCreate.push({
      name: item.name.trim(),
      sku,
      description: item.description?.trim() || null,
      imageUrl,
      price: Number(item.price || 0),
      costPrice: 0,
      isVeg: inferIsVeg(catName, item.name),
      isAvailable: Boolean(item.isAvailable),
      categoryId,
      subcategoryId: null,
    });
  }

  const res = await prisma.menuItem.createMany({ data: itemsToCreate });

  console.log(
    `Successfully imported ${categoryIdByName.size} categories and ${res.count} menu items.`
  );
}

main()
  .catch((err) => {
    console.error("Keeta import failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
