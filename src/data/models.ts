import { PhoneModel } from "@/types";

export const DEFAULT_PHONE_MODELS: PhoneModel[] = [
  // Apple
  { id: "iphone-16-pro-max", brand: "Apple", name: "iPhone 16 Pro Max", series: "iPhone 16", popular: true },
  { id: "iphone-16-pro", brand: "Apple", name: "iPhone 16 Pro", series: "iPhone 16", popular: true },
  { id: "iphone-16", brand: "Apple", name: "iPhone 16", series: "iPhone 16", popular: true },
  { id: "iphone-15-pro-max", brand: "Apple", name: "iPhone 15 Pro Max", series: "iPhone 15", popular: true },
  { id: "iphone-15-pro", brand: "Apple", name: "iPhone 15 Pro", series: "iPhone 15" },
  { id: "iphone-15", brand: "Apple", name: "iPhone 15", series: "iPhone 15", popular: true },
  { id: "iphone-14-pro-max", brand: "Apple", name: "iPhone 14 Pro Max", series: "iPhone 14" },
  { id: "iphone-14", brand: "Apple", name: "iPhone 14", series: "iPhone 14" },
  { id: "iphone-13", brand: "Apple", name: "iPhone 13", series: "iPhone 13" },

  // Samsung
  { id: "galaxy-s25-ultra", brand: "Samsung", name: "Galaxy S25 Ultra", series: "Galaxy S", popular: true },
  { id: "galaxy-s24-ultra", brand: "Samsung", name: "Galaxy S24 Ultra", series: "Galaxy S", popular: true },
  { id: "galaxy-s24", brand: "Samsung", name: "Galaxy S24", series: "Galaxy S" },
  { id: "galaxy-s23-ultra", brand: "Samsung", name: "Galaxy S23 Ultra", series: "Galaxy S" },
  { id: "galaxy-z-flip-6", brand: "Samsung", name: "Galaxy Z Flip 6", series: "Galaxy Z" },
  { id: "galaxy-a55", brand: "Samsung", name: "Galaxy A55 5G", series: "Galaxy A" },

  // OnePlus
  { id: "oneplus-13", brand: "OnePlus", name: "OnePlus 13", series: "Flagship", popular: true },
  { id: "oneplus-12", brand: "OnePlus", name: "OnePlus 12", series: "Flagship" },
  { id: "oneplus-12r", brand: "OnePlus", name: "OnePlus 12R", series: "R Series" },
  { id: "oneplus-nord-4", brand: "OnePlus", name: "OnePlus Nord 4", series: "Nord" },

  // Vivo
  { id: "vivo-x200-pro", brand: "Vivo", name: "Vivo X200 Pro", series: "X Series", popular: true },
  { id: "vivo-v40-pro", brand: "Vivo", name: "Vivo V40 Pro", series: "V Series" },
  { id: "vivo-t3-ultra", brand: "Vivo", name: "Vivo T3 Ultra", series: "T Series" },

  // Oppo
  { id: "oppo-find-x8", brand: "Oppo", name: "Oppo Find X8", series: "Find", popular: true },
  { id: "oppo-reno-12-pro", brand: "Oppo", name: "Oppo Reno 12 Pro", series: "Reno" },

  // Xiaomi
  { id: "xiaomi-14-ultra", brand: "Xiaomi", name: "Xiaomi 14 Ultra", series: "14 Series" },
  { id: "redmi-note-14-pro-plus", brand: "Xiaomi", name: "Redmi Note 14 Pro+", series: "Redmi Note" },

  // Nothing
  { id: "nothing-phone-2a-plus", brand: "Nothing", name: "Nothing Phone (2a) Plus", series: "Phone (2a)", popular: true },
  { id: "nothing-phone-2", brand: "Nothing", name: "Nothing Phone (2)", series: "Phone (2)" },

  // Google
  { id: "pixel-9-pro-xl", brand: "Google", name: "Pixel 9 Pro XL", series: "Pixel 9", popular: true },
  { id: "pixel-9", brand: "Google", name: "Pixel 9", series: "Pixel 9" },
];
