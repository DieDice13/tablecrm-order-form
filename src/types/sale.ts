export type GoodsItem = {
  price: number;
  quantity: number;
  unit: number;
  discount: number;
  sum_discounted: number;
  nomenclature: number;
};

export type SalePayload = {
  priority: number;
  dated: number;
  operation: string;
  tax_included: boolean;
  tax_active: boolean;
  goods: GoodsItem[];
  settings: Record<string, unknown>;
  warehouse?: number;
  contragent?: number;
  paybox?: number;
  organization?: number;
  status?: boolean;
  paid_rubles?: number | string;
  paid_lt?: number;
  loyality_card_id?: number;
};
