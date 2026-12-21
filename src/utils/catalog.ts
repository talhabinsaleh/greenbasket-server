// Grocery categories ("aisles"). The website has the same list in lib/constants.ts.
export const CATEGORIES = [
  { key: "fruits", label: "Fresh Fruits" },
  { key: "vegetables", label: "Vegetables" },
  { key: "dairy-eggs", label: "Dairy & Eggs" },
  { key: "meat-fish", label: "Meat & Fish" },
  { key: "bakery", label: "Bakery" },
  { key: "pantry", label: "Rice, Dal & Pantry" },
  { key: "spices", label: "Spices & Herbs" },
  { key: "snacks", label: "Snacks & Dry Fruits" },
] as const;

export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key) as string[];
export const categoryLabel = (key: string) => CATEGORIES.find((c) => c.key === key)?.label ?? key;

// Delivery: a flat charge, free once the basket (after discounts) reaches the threshold
export const DELIVERY_CHARGE = 60;
export const FREE_DELIVERY_FROM = 1500;
export const LOW_STOCK = 10;
