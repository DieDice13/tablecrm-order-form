import { useEffect, useState, useMemo } from "react";
import {
  getOrganizations,
  getWarehouses,
  getPayboxes,
  getNomenclature,
  getPrices,
  createSale,
  getContragentByPhone,
  getPriceTypes,
} from "../api";
import type {
  Organization,
  Warehouse,
  Paybox,
  Nomenclature,
  PriceType,
  Price,
} from "../types/api";
import type { SalePayload } from "../types/sale";

type GoodWithPrices = Nomenclature & { prices: Price[] };

type ToastType = "success" | "info" | "warning" | "error";
type Toast = { id: number; text: string; type: ToastType };

export default function OrderForm({ token }: { token: string }) {
  const [currentToken, setCurrentToken] = useState(token);
  const [showSettings, setShowSettings] = useState(false);

  // Toast: хранится один объект или null
  const [toast, setToast] = useState<Toast | null>(null);

  // Dictionaries
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [payboxes, setPayboxes] = useState<Paybox[]>([]);
  const [priceTypes, setPriceTypes] = useState<PriceType[]>([]);
  const [nomenclature, setNomenclature] = useState<GoodWithPrices[]>([]);

  // Selections
  const [selectedOrg, setSelectedOrg] = useState<number | null>(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState<number | null>(
    null
  );
  const [selectedPaybox, setSelectedPaybox] = useState<number | null>(null);
  const [selectedPriceType, setSelectedPriceType] = useState<number | null>(
    null
  );
  const [selectedGood, setSelectedGood] = useState<GoodWithPrices | null>(null);

  // Client search
  const [phone, setPhone] = useState("");
  const [contragentId, setContragentId] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchAttempted, setSearchAttempted] = useState(false);

  // Quantity
  const [quantity, setQuantity] = useState<number>(1);

  // Typeahead query for goods
  const [goodQuery, setGoodQuery] = useState("");
  const [goodFocused, setGoodFocused] = useState(false);

  // Current time in seconds (lazy init)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const interval = setInterval(
      () => setNow(Math.floor(Date.now() / 1000)),
      60_000
    );
    return () => clearInterval(interval);
  }, []);

  // Derived labels
  const selectedOrgName = organizations.find(
    (o) => o.id === selectedOrg
  )?.full_name;
  const selectedWarehouseName = warehouses.find(
    (w) => w.id === selectedWarehouse
  )?.name;
  const selectedPayboxName = payboxes.find(
    (p) => p.id === selectedPaybox
  )?.name;
  const selectedPriceTypeName = priceTypes.find(
    (pt) => pt.id === selectedPriceType
  )?.name;

  // Form ready
  const isFormReady =
    !!selectedOrg &&
    !!selectedWarehouse &&
    !!selectedPaybox &&
    !!selectedGood &&
    !!selectedPriceType &&
    !!contragentId;

  // Debug: log selected good prices
  useEffect(() => {
    if (selectedGood) {
      console.log("Selected good prices:", selectedGood.prices);
    }
  }, [selectedGood]);

  // Find price object: compare price_type_name (from API) with selectedPriceTypeName and check dates
  const selectedPriceObj = useMemo(() => {
    if (!selectedGood || !selectedPriceTypeName) return null;

    const price = (selectedGood.prices || []).find((p) => {
      const typeMatch = p.price_type_name === selectedPriceTypeName;
      const fromOk = !p.date_from || p.date_from <= now;
      const toOk = !p.date_to || now <= p.date_to;
      const positive = Number(p.price) > 0;
      return typeMatch && fromOk && toOk && positive;
    });

    return price || null;
  }, [selectedGood, selectedPriceTypeName, now]);

  const selectedPrice = selectedPriceObj?.price ?? 0;
  const totalSum = Number((selectedPrice * quantity).toFixed(2));

  // Load dictionaries and merge prices into goods (prices normalized in api.ts)
  useEffect(() => {
    if (!currentToken) return;

    async function loadData() {
      try {
        const orgs = await getOrganizations(currentToken);
        setOrganizations(orgs.result);

        const whs = await getWarehouses(currentToken);
        setWarehouses(whs.result);

        const pbs = await getPayboxes(currentToken);
        setPayboxes(pbs.result);

        const goodsRes = await getNomenclature(currentToken);
        const pricesRes = await getPrices(currentToken);

        const enrichedGoods: GoodWithPrices[] = goodsRes.result.map(
          (g: Nomenclature) => ({
            ...g,
            prices: pricesRes.result.filter(
              (pr: Price) => pr.nomenclature === g.id
            ),
          })
        );

        setNomenclature(enrichedGoods);

        const pts = await getPriceTypes(currentToken);
        setPriceTypes(pts.result);
      } catch (err) {
        console.error("Load data error:", err);
        showToast("Ошибка загрузки справочников. Смотри консоль.", "error");
      }
    }

    loadData();
  }, [currentToken]);

  // Toast helper: showToast(text, type)
  const showToast = (text: string, type: ToastType = "info") => {
    setToast({ id: Date.now(), text, type });
  };

  // Auto-hide toast by type
  useEffect(() => {
    if (!toast) return;
    // durations in ms
    const durations: Record<ToastType, number> = {
      success: 3500,
      info: 3500,
      warning: 5000,
      error: 10000,
    };
    const duration = durations[toast.type] ?? 3500;
    const t = setTimeout(() => setToast(null), duration);
    return () => clearTimeout(t);
  }, [toast]);

  // Handle phone input: reset previous search state while typing
  const handlePhoneChange = (value: string) => {
    setPhone(value);
    setContragentId(null);
    setSearchAttempted(false);
  };

  const handleFindContragent = async () => {
    if (!phone) return;
    setIsSearching(true);
    try {
      const data = await getContragentByPhone(currentToken, phone);
      setSearchAttempted(true);

      if (data.result?.length > 0) {
        setContragentId(data.result[0].id);
        showToast(
          `Клиент найден: ${data.result[0].full_name || "Без имени"}`,
          "success"
        );
      } else {
        setContragentId(null);
        showToast("Клиент не найден", "warning");
      }
    } catch (err) {
      console.error("Find contragent error:", err);
      setContragentId(null);
      setSearchAttempted(true);
      showToast("Ошибка поиска клиента. Смотри консоль.", "error");
    } finally {
      setIsSearching(false);
    }
  };

  const handleCreateOrder = async (status: boolean) => {
    if (!isFormReady) {
      showToast("Не все обязательные поля заполнены", "warning");
      return;
    }

    if (!selectedPriceObj) {
      showToast(
        "Для выбранного товара нет актуальной цены по выбранному типу.",
        "warning"
      );
      return;
    }

    const goodsItem = {
      price: selectedPriceObj.price,
      quantity,
      unit: selectedPriceObj.unit ?? selectedGood!.unit,
      discount: 0,
      sum_discounted: 0,
      nomenclature: selectedGood!.id,
    };

    const payload: SalePayload = {
      priority: 0,
      dated: Math.floor(Date.now() / 1000),
      operation: "Заказ",
      tax_included: true,
      tax_active: true,
      goods: [goodsItem],
      settings: {},
      warehouse: selectedWarehouse!,
      contragent: contragentId!,
      paybox: selectedPaybox!,
      organization: selectedOrg!,
      status,
      paid_rubles: Number((selectedPriceObj.price * quantity).toFixed(2)),
      paid_lt: 0,
    };

    try {
      const res = await createSale(currentToken, [payload]);
      console.log("Заказ создан:", res);
      showToast(
        status ? "Заказ создан и проведён!" : "Заказ создан!",
        "success"
      );
    } catch (err) {
      console.error("Create sale error:", err);
      showToast("Ошибка при создании заказа. Смотри консоль.", "error");
    }
  };

  // Typeahead list: show filtered when typing, or show top items when focused and empty
  const visibleGoods = useMemo(() => {
    const list = nomenclature || [];
    if (goodQuery.trim()) {
      return list
        .filter((g) => g.name.toLowerCase().includes(goodQuery.toLowerCase()))
        .slice(0, 50);
    }
    if (goodFocused) {
      return list.slice(0, 50);
    }
    return [];
  }, [nomenclature, goodQuery, goodFocused]);

  return (
    <div className="max-w-2xl mx-auto mt-6 bg-white shadow p-4 md:p-6 rounded">
      {/* Header: responsive */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4 gap-4">
        <div className="w-full md:w-auto">
          <h2 className="text-lg md:text-xl font-semibold">Создание заказа</h2>
          <div className="text-xs text-gray-500 mt-1">
            {selectedOrgName && <span>Орг: {selectedOrgName} </span>}
            {selectedWarehouseName && (
              <span> • Склад: {selectedWarehouseName} </span>
            )}
            {selectedPayboxName && <span> • Счёт: {selectedPayboxName}</span>}
          </div>
        </div>

        <div className="w-full md:w-auto text-right">
          <button
            onClick={() => setShowSettings((s) => !s)}
            className="text-sm text-gray-600 hover:underline"
            aria-expanded={showSettings}
            aria-controls="settings-panel"
          >
            Настройки (токен) {showSettings ? "▲" : "▼"}
          </button>
          <div className="text-xs text-gray-400 mt-1">
            Показать/скрыть поле ввода токена
          </div>
        </div>
      </div>

      {/* Settings panel */}
      {showSettings && (
        <div id="settings-panel" className="mb-4 p-3 border rounded bg-gray-50">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Токен доступа
          </label>
          <input
            type="text"
            value={currentToken}
            onChange={(e) => setCurrentToken(e.target.value)}
            placeholder="Введите токен"
            className="w-full border p-2 rounded"
          />
          {currentToken && (
            <p className="text-xs text-gray-500 mt-1">
              Текущий токен: {currentToken.slice(0, 8)}…{currentToken.slice(-6)}
            </p>
          )}
        </div>
      )}

      {/* Toast UI: desktop top-right, mobile bottom-center */}
      {toast && (
        <>
          {/* Desktop / tablet */}
          <div
            className="hidden sm:block fixed right-4 top-4 px-4 py-2 rounded shadow text-white z-50"
            role="status"
            aria-live="polite"
            style={{
              background:
                toast.type === "success"
                  ? "#16a34a"
                  : toast.type === "error"
                  ? "#dc2626"
                  : toast.type === "warning"
                  ? "#b45309"
                  : "#2563eb",
            }}
          >
            <div className="flex items-center gap-3">
              <span>{toast.text}</span>
              <button
                onClick={() => setToast(null)}
                className="text-xs opacity-80 hover:opacity-100 ml-2"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Mobile */}
          <div
            className="block sm:hidden fixed left-1/2 transform -translate-x-1/2 bottom-4 px-4 py-2 rounded shadow text-white z-50"
            role="status"
            aria-live="polite"
            style={{
              background:
                toast.type === "success"
                  ? "#16a34a"
                  : toast.type === "error"
                  ? "#dc2626"
                  : toast.type === "warning"
                  ? "#b45309"
                  : "#2563eb",
            }}
          >
            <div className="flex items-center gap-3">
              <span>{toast.text}</span>
              <button
                onClick={() => setToast(null)}
                className="text-xs opacity-80 hover:opacity-100 ml-2"
              >
                ✕
              </button>
            </div>
          </div>
        </>
      )}

      {/* Phone */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Телефон клиента (без +7)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={phone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            placeholder="Например: 77011234567"
            className="flex-1 border p-2 rounded"
          />
          <button
            type="button"
            onClick={handleFindContragent}
            disabled={isSearching || !phone}
            className={`px-4 py-3 rounded text-white transition ${
              isSearching
                ? "bg-gray-500 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isSearching ? "Идёт поиск..." : "Найти"}
          </button>
        </div>

        {searchAttempted && contragentId === null && phone && (
          <p className="text-red-600 text-sm mt-1">Клиент не найден</p>
        )}

        {contragentId && (
          <p className="text-xs text-gray-500 mt-1">
            ID контрагента: {contragentId}
          </p>
        )}
      </div>

      {/* Organization */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Организация
        </label>
        <select
          className="w-full border p-2 rounded cursor-pointer"
          onChange={(e) => setSelectedOrg(Number(e.target.value))}
          value={selectedOrg ?? ""}
        >
          <option value="">Выберите организацию</option>
          {organizations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.full_name}
            </option>
          ))}
        </select>
      </div>

      {/* Warehouse */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Склад
        </label>
        <select
          className="w-full border p-2 rounded cursor-pointer"
          onChange={(e) => setSelectedWarehouse(Number(e.target.value))}
          value={selectedWarehouse ?? ""}
        >
          <option value="">Выберите склад</option>
          {warehouses.map((wh) => (
            <option key={wh.id} value={wh.id}>
              {wh.name}
            </option>
          ))}
        </select>
      </div>

      {/* Paybox */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Счёт
        </label>
        <select
          className="w-full border p-2 rounded cursor-pointer"
          onChange={(e) => setSelectedPaybox(Number(e.target.value))}
          value={selectedPaybox ?? ""}
        >
          <option value="">Выберите счёт</option>
          {payboxes.map((pb) => (
            <option key={pb.id} value={pb.id}>
              {pb.name}
            </option>
          ))}
        </select>
      </div>

      {/* Price type */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Тип цены
        </label>
        <select
          className="w-full border p-2 rounded cursor-pointer"
          onChange={(e) => setSelectedPriceType(Number(e.target.value))}
          value={selectedPriceType ?? ""}
        >
          <option value="">Выберите тип цены</option>
          {priceTypes.map((pt) => (
            <option key={pt.id} value={pt.id}>
              {pt.name}
            </option>
          ))}
        </select>
      </div>

      {/* Product typeahead */}
      <div className="mb-3 relative">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Товар
        </label>
        <input
          type="text"
          value={goodQuery}
          onChange={(e) => setGoodQuery(e.target.value)}
          onFocus={() => setGoodFocused(true)}
          onBlur={() => setTimeout(() => setGoodFocused(false), 150)}
          placeholder="Начните вводить название товара..."
          className="w-full border p-2 rounded"
        />

        {visibleGoods.length > 0 && (
          <ul className="absolute left-0 right-0 z-30 border rounded mt-1 max-h-56 overflow-auto bg-white shadow">
            {visibleGoods.map((g) => (
              <li
                key={g.id}
                onMouseDown={() => {
                  setSelectedGood(g);
                  setGoodQuery("");
                }}
                className="p-2 hover:bg-gray-100 cursor-pointer text-sm"
              >
                <div className="font-medium">{g.name}</div>
                <div className="text-xs text-gray-500">
                  {g.unit_name || g.unit}
                </div>
              </li>
            ))}
          </ul>
        )}

        {!goodQuery && selectedGood && (
          <p className="text-xs text-gray-500 mt-1">
            Выбран: {selectedGood.name} —{" "}
            {selectedGood.unit_name || selectedGood.unit}
          </p>
        )}
      </div>

      {/* Quantity */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Количество
        </label>
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) =>
            setQuantity(Math.max(1, Number(e.target.value || 1)))
          }
          className="w-32 border p-2 rounded"
        />
      </div>

      {/* Totals */}
      <p className="mb-2 text-sm text-gray-700">
        Итого товаров: {selectedGood ? quantity : 0}
      </p>
      <p className="mb-2 text-sm text-gray-700">Сумма: {totalSum} ₽</p>

      {/* Simple notice if not ready */}
      {!isFormReady && (
        <div className="mb-3 text-sm text-yellow-700 bg-yellow-50 border border-yellow-100 p-2 rounded">
          Не все обязательные поля заполнены
        </div>
      )}

      {selectedGood && selectedPriceType && selectedPrice === 0 && (
        <div className="text-red-600 text-sm mb-2">
          <p>У выбранного товара нет актуальной цены по выбранному типу.</p>
          {(selectedGood.prices || [])
            .filter((p) => p.price_type_name === selectedPriceTypeName)
            .map((p) => (
              <p key={p.id} className="text-xs text-gray-500">
                Период:{" "}
                {p.date_from
                  ? new Date(p.date_from * 1000).toLocaleDateString()
                  : "—"}{" "}
                —{" "}
                {p.date_to
                  ? new Date(p.date_to * 1000).toLocaleDateString()
                  : "—"}
                ; Цена: {p.price}
              </p>
            ))}
        </div>
      )}

      {/* Action buttons: stacked on mobile, inline on desktop */}
      <div className="flex flex-col sm:flex-row gap-3 mt-4">
        <button
          onClick={() => handleCreateOrder(false)}
          className={`w-full sm:flex-1 py-3 rounded text-white transition ${
            selectedPrice > 0
              ? "bg-green-600 hover:bg-green-700"
              : "bg-green-500/70"
          }`}
        >
          Создать продажу
        </button>

        <button
          onClick={() => handleCreateOrder(true)}
          className={`w-full sm:flex-1 py-3 rounded text-white transition ${
            selectedPrice > 0
              ? "bg-blue-600 hover:bg-blue-700"
              : "bg-blue-500/70"
          }`}
        >
          Создать и провести
        </button>
      </div>
    </div>
  );
}
