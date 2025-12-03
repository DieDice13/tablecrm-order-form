import axios from "axios";
import type { SalePayload } from "./types/sale";
import type { PriceApiRaw, PriceType, Price } from "./types/api";

const API_URL = "https://app.tablecrm.com/api/v1";

// Клиенты
export async function getContragentByPhone(token: string, phone: string) {
  const res = await axios.get(`${API_URL}/contragents/`, {
    params: { token, phone },
  });
  return res.data;
}

// Счета
export async function getPayboxes(token: string) {
  const res = await axios.get(`${API_URL}/payboxes/`, { params: { token } });
  return res.data;
}

// Организации
export async function getOrganizations(token: string) {
  const res = await axios.get(`${API_URL}/organizations/`, {
    params: { token },
  });
  return res.data;
}

// Склады
export async function getWarehouses(token: string) {
  const res = await axios.get(`${API_URL}/warehouses/`, { params: { token } });
  return res.data;
}

// Типы цен
export async function getPriceTypes(
  token: string
): Promise<{ result: PriceType[] }> {
  const res = await axios.get(`${API_URL}/price_types/`, { params: { token } });
  return res.data;
}

// Товары
export async function getNomenclature(token: string) {
  const res = await axios.get(`${API_URL}/nomenclature/`, {
    params: { token },
  });
  return res.data;
}

// Цены — нормализуем ответ API в единый формат Price
export async function getPrices(token: string): Promise<{ result: Price[] }> {
  const res = await axios.get(`${API_URL}/prices/`, { params: { token } });
  const raw: { result: PriceApiRaw[] } = res.data;

  const normalized: Price[] = (raw.result || []).map((p) => ({
    id: p.id,
    nomenclature: p.nomenclature_id ?? p.nomenclature ?? 0,
    price_type_name: p.price_type ?? p.price_type_name ?? "",
    price: Number(p.price),
    date_from: p.date_from ?? p.date_from ?? 0,
    date_to: p.date_to ?? p.date_to ?? 0,
    unit: p.unit ?? undefined,
    unit_name: p.unit_name ?? undefined,
  }));

  return { result: normalized };
}

// Создание заказа
export async function createSale(
  token: string,
  payload: SalePayload[]
): Promise<unknown> {
  const res = await axios.post(`${API_URL}/docs_sales/`, payload, {
    params: { token },
  });
  return res.data;
}
