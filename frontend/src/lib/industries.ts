import { IndustryCategory } from "@/types/master-container";

export interface IndustryPresetConfig {
  id: IndustryCategory;
  label: string;
  shortLabel: string;
  primaryFieldLabel: string;
  secondaryFieldLabel: string;
  badgeSectionLabel: string;
  badgeOptions: string[];
  defaultBadge: string;
  sampleBrand: {
    brand_name: string;
    product_name: string;
    volume: string;
  };
  sampleContent: {
    ingredients: string;
    directions: string;
  };
  artworkPrimaryHeader: string;
  artworkSecondaryHeader: string;
  artworkFooterPrefix: string;
}

export const INDUSTRY_PRESETS: Record<IndustryCategory, IndustryPresetConfig> = {
  cosmetics: {
    id: "cosmetics",
    label: "Cosmetics & Skincare",
    shortLabel: "Cosmetics",
    primaryFieldLabel: "Ingredient List (INCI)",
    secondaryFieldLabel: "Directions for Use",
    badgeSectionLabel: "Period After Opening (PAO)",
    badgeOptions: ["6M", "9M", "12M", "18M", "24M", "36M"],
    defaultBadge: "12M",
    sampleBrand: {
      brand_name: "Lumière Botanics",
      product_name: "Hydrating Night Cream",
      volume: "50 ml / 1.7 fl oz",
    },
    sampleContent: {
      ingredients:
        "Aqua, Glycerin, Butylene Glycol, Squalane, Niacinamide, Sodium Hyaluronate, Ceramide NP, Tocopherol, Phenoxyethanol",
      directions:
        "Apply a pea sized amount to clean skin each evening. Avoid contact with eyes.",
    },
    artworkPrimaryHeader: "INGREDIENTS",
    artworkSecondaryHeader: "DIRECTIONS",
    artworkFooterPrefix: "PAO",
  },
  supplements: {
    id: "supplements",
    label: "Supplements & Nutraceuticals",
    shortLabel: "Supplements",
    primaryFieldLabel: "Supplement Facts & Actives",
    secondaryFieldLabel: "Suggested Use & DSHEA Disclaimer",
    badgeSectionLabel: "Count / Certification",
    badgeOptions: ["30 Servings", "60 Caps", "GMP", "Vegan", "Non-GMO", "NSF"],
    defaultBadge: "60 Caps",
    sampleBrand: {
      brand_name: "Verve Labs",
      product_name: "Magnesium Glycinate Complex",
      volume: "60 Capsules · Net Wt. 48 g",
    },
    sampleContent: {
      ingredients:
        "Serving Size: 2 Capsules | Magnesium (as Magnesium Bisglycinate) 400 mg (95% DV). Other Ingredients: Hypromellose (capsule), Rice Flour, Magnesium Stearate.",
      directions:
        "Take 2 capsules daily with food. This statement has not been evaluated by the FDA. This product is not intended to diagnose, treat, cure, or prevent any disease.",
    },
    artworkPrimaryHeader: "SUPPLEMENT FACTS",
    artworkSecondaryHeader: "SUGGESTED USE & DISCLAIMER",
    artworkFooterPrefix: "CERT",
  },
  food: {
    id: "food",
    label: "Food & Beverage",
    shortLabel: "Food & Bev",
    primaryFieldLabel: "Nutrition Facts & Ingredients",
    secondaryFieldLabel: "Allergens & Storage / FSSAI",
    badgeSectionLabel: "Dietary / FSSAI Mark",
    badgeOptions: ["Veg (Green)", "Non-Veg", "FSSAI", "Organic", "GF", "Kosher"],
    defaultBadge: "Veg (Green)",
    sampleBrand: {
      brand_name: "Kora Roasters",
      product_name: "Single Origin Matcha Tin",
      volume: "100 g / 3.5 oz",
    },
    sampleContent: {
      ingredients:
        "Ingredients: 100% Ceremonial Grade Organic Green Tea. Nutrition per 100g: Energy 320 kcal, Protein 24g, Total Fat 3g, Carbs 48g, Added Sugars 0g, Sodium 12mg.",
      directions:
        "Allergens: Packed in a facility that processes tree nuts. Store in a cool, dry place. FSSAI Lic. No. 10021043000123. Best before 12 months.",
    },
    artworkPrimaryHeader: "NUTRITION & INGREDIENTS",
    artworkSecondaryHeader: "ALLERGENS & STORAGE",
    artworkFooterPrefix: "MARK",
  },
  retail: {
    id: "retail",
    label: "General Retail & Electronics",
    shortLabel: "Retail / Tech",
    primaryFieldLabel: "Technical Specs & Box Contents",
    secondaryFieldLabel: "Safety Warnings & Compliance",
    badgeSectionLabel: "Compliance & Recycling Marks",
    badgeOptions: ["CE + RoHS", "FCC + CE", "WEEE Bin", "PAP 20", "UKCA", "UL Listed"],
    defaultBadge: "CE + RoHS",
    sampleBrand: {
      brand_name: "Aether Audio",
      product_name: "Studio ANC Wireless Earbuds",
      volume: "1 Unit · Net Wt. 185 g",
    },
    sampleContent: {
      ingredients:
        "Model: AE-204 | Input: 5V 1A USB-C | Bluetooth 5.3 | Battery: 420mAh Li-Ion. In the Box: Earbuds, Charging Case, USB-C Cable, Quick Start Guide.",
      directions:
        "WARNING: Contains Lithium-Ion battery. Dispose of separately per WEEE directive. Complies with Part 15 of FCC Rules, CE, and RoHS.",
    },
    artworkPrimaryHeader: "SPECIFICATIONS",
    artworkSecondaryHeader: "SAFETY & COMPLIANCE",
    artworkFooterPrefix: "MARKS",
  },
};
