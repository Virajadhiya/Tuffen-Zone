export type CoverStyle =
  | "MagSafe"
  | "Matte"
  | "Transparent"
  | "Leather"
  | "Aramid"
  | "Rugged"
  | "Designer"
  | "Silicone";

export interface PhoneModel {
  id: string;
  brand: string;
  name: string;
  series?: string;
  popular?: boolean;
}

export interface CoverItem {
  id: string;
  designCode: string;
  title: string;
  style: CoverStyle;
  colorName: string;
  description: string;
  highlights: string[];
  modelIds: string[];
  imageUrl: string;
  isNewLaunch: boolean;
  likesCount: number;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  announcement: string;
  address: string;
  city: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  hours: string;
  mapsUrl: string;
  accentColor: string;
  codePrefix: string;
}

export interface StoreDatabase {
  settings: StoreSettings;
  models: PhoneModel[];
  covers: CoverItem[];
  /** Maps phone number (10 digits) -> array of liked cover IDs */
  userLikes: Record<string, string[]>;
}

export interface AdminInsights {
  totalCovers: number;
  totalLikes: number;
  totalCustomers: number;
  newLaunchesCount: number;
  activeModelsCount: number;
  topLikedCovers: CoverItem[];
  brandBreakdown: Array<{
    brand: string;
    coverCount: number;
    likesCount: number;
  }>;
  styleBreakdown: Array<{
    style: CoverStyle;
    count: number;
    likesCount: number;
  }>;
  topModelsByLikes: Array<{
    modelId: string;
    modelName: string;
    brand: string;
    likesCount: number;
    coverCount: number;
  }>;
}
