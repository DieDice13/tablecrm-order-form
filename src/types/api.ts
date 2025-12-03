export interface Organization {
  id: number;
  full_name: string;
  short_name: string;
  inn: number;
  kpp: number;
  ogrn: number;
  org_type: string;
  tax_type: string;
  tax_percent: number;
  registration_date: number;
  updated_at: number;
  created_at: number;
}

export interface Warehouse {
  id: number;
  name: string;
  type: string;
  description: string;
  address: string;
  phone: string;
  parent: number;
  is_public: boolean;
  status: boolean;
  longitude: number;
  latitude: number;
  updated_at: number;
  created_at: number;
}

export interface Paybox {
  id: number;
  name: string;
  updated_at: number;
  created_at: number;
}

export interface Nomenclature {
  id: number;
  name: string;
  type: string;
  description_short: string;
  description_long: string;
  unit: number;
  category: number | null;
  manufacturer: number | null;
  unit_name: string;
  barcodes: string[];
  updated_at: number;
  created_at: number;
}

export interface PriceType {
  id: number;
  name: string;
}

// Raw price shape as returned by API (examples vary)
export interface PriceApiRaw {
  id: number;
  nomenclature_id?: number;
  nomenclature?: number;
  nomenclature_name?: string;
  price_type?: string;
  price_type_name?: string;
  price: number | string;
  date_from?: number;
  date_to?: number;
  unit?: number;
  unit_name?: string;
}

// Normalized price used in app
export interface Price {
  id: number;
  nomenclature: number;
  price_type_name: string;
  price: number;
  date_from?: number;
  date_to?: number;
  unit?: number;
  unit_name?: string;
}
