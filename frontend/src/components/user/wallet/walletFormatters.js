import { getCurrencySymbol } from "../../../utills/currencyUtils";

export const DEFAULT_WALLET_CURRENCY = "USD";

export const WALLET_CURRENCY_META = {
  USD: { code: "USD", name: "US Dollar", symbol: "$" },
  INR: { code: "INR", name: "Indian Rupee", symbol: "₹" },
  EUR: { code: "EUR", name: "Euro", symbol: "€" },
  GBP: { code: "GBP", name: "British Pound", symbol: "£" },
};

export const SUPPORTED_TOPUP_CURRENCIES = ["USD", "INR", "EUR", "GBP"];

export const WALLET_FX_RATES_TO_USD = {
  USD: 1,
  INR: 0.0106066,
  GBP: 1.3545,
  EUR: 1.1729,
};

export const TOPUP_AMOUNT_PRESETS = {
  USD: [5, 10, 25, 50],
  INR: [100, 500, 1000, 2000],
  EUR: [5, 10, 25, 50],
  GBP: [5, 10, 25, 50],
};

/**
 * Return quick preset amounts for the selected top-up currency.
 * @param {string} [currency]
 * @returns {number[]}
 */
export const getTopupPresets = (currency) => {
  const code = normalizeCurrencyCode(currency);
  return TOPUP_AMOUNT_PRESETS[code] || TOPUP_AMOUNT_PRESETS.USD;
};

/**
 * Estimate converted wallet credit using backend-aligned USD exchange rates.
 * @param {number|string} amount
 * @param {string} [fromCurrency="USD"]
 * @param {string} [toCurrency="USD"]
 * @returns {{ amount: number, currency: string, fxRate: number } | null}
 */
export const estimateWalletCredit = (
  amount,
  fromCurrency = DEFAULT_WALLET_CURRENCY,
  toCurrency = DEFAULT_WALLET_CURRENCY
) => {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const source = normalizeCurrencyCode(fromCurrency);
  const target = normalizeCurrencyCode(toCurrency);
  if (source === target) {
    return {
      amount: Number(numeric.toFixed(2)),
      currency: target,
      fxRate: 1,
    };
  }

  const fromRate = WALLET_FX_RATES_TO_USD[source];
  const toRate = WALLET_FX_RATES_TO_USD[target];
  if (!fromRate || !toRate) return null;

  const converted = Math.round(((numeric * fromRate) / toRate) * 100) / 100;
  return {
    amount: converted,
    currency: target,
    fxRate: Number((fromRate / toRate).toFixed(6)),
  };
};

export const WALLET_PURPOSE_LABELS = {
  wallet_funding: "Wallet Top-Up",
  artist_subscription: "Artist Subscription",
  subscription_renewal: "Auto-Renewal",
  refund: "Refund",
  adjustment: "Adjustment",
};

/**
 * Normalize a currency code with USD default.
 * @param {string} [currency]
 * @returns {string}
 */
export const normalizeCurrencyCode = (currency) => {
  if (!currency || typeof currency !== "string") return DEFAULT_WALLET_CURRENCY;
  const cleaned = currency.trim().toUpperCase();
  return cleaned || DEFAULT_WALLET_CURRENCY;
};

/**
 * Return human-readable currency metadata for display.
 * @param {string} [currency]
 * @returns {{ code: string, name: string, symbol: string }}
 */
export const getWalletCurrencyMeta = (currency) => {
  const code = normalizeCurrencyCode(currency);
  return (
    WALLET_CURRENCY_META[code] || {
      code,
      name: code,
      symbol: getCurrencySymbol(code),
    }
  );
};

/**
 * Format a numeric wallet balance cleanly with currency symbol and grouping.
 * @param {number|string} amount
 * @param {string} [currency="USD"]
 * @returns {string}
 */
export const formatWalletBalance = (amount, currency = DEFAULT_WALLET_CURRENCY) => {
  const code = normalizeCurrencyCode(currency);
  const symbol = getCurrencySymbol(code);
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;

  const isZeroDecimalCurrency = code === "JPY" && Number.isInteger(safeAmount);
  const formattedNumber = safeAmount.toLocaleString("en-US", {
    minimumFractionDigits: isZeroDecimalCurrency ? 0 : 2,
    maximumFractionDigits: isZeroDecimalCurrency ? 0 : 2,
  });

  return `${symbol}${formattedNumber}`;
};

/**
 * Map backend wallet status to restrained badge styles and label.
 * @param {string} [status]
 */
export const getWalletStatusMeta = (status) => {
  const normalized =
    typeof status === "string" ? status.trim().toLowerCase() : "active";

  const statusMap = {
    active: {
      label: "Active",
      badgeClass:
        "bg-emerald-950/60 text-emerald-300 border border-emerald-800/60",
    },
    frozen: {
      label: "Frozen",
      badgeClass: "bg-amber-950/60 text-amber-300 border border-amber-800/60",
    },
    suspended: {
      label: "Suspended",
      badgeClass: "bg-red-950/60 text-red-300 border border-red-800/60",
    },
  };

  return (
    statusMap[normalized] || {
      label: normalized
        ? normalized.charAt(0).toUpperCase() + normalized.slice(1)
        : "Active",
      badgeClass: "bg-slate-800 text-slate-300 border border-slate-700",
    }
  );
};

/**
 * Format a short wallet reference suffix without dots.
 * @param {string} [walletId]
 * @returns {string}
 */
export const maskWalletId = (walletId) => {
  if (!walletId || typeof walletId !== "string") return "";
  if (walletId.length <= 8) return walletId;
  return `ID ${walletId.slice(-6).toUpperCase()}`;
};

/**
 * Convert ledger purpose enum into readable display label.
 * @param {string} [purpose]
 * @returns {string}
 */
export const formatLedgerPurpose = (purpose) => {
  if (!purpose || typeof purpose !== "string") return "Transaction";
  const key = purpose.trim().toLowerCase();
  if (WALLET_PURPOSE_LABELS[key]) return WALLET_PURPOSE_LABELS[key];

  return key
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

/**
 * Format a ledger ISO timestamp cleanly for display.
 * @param {string|Date} [dateValue]
 * @returns {string}
 */
export const formatLedgerDate = (dateValue) => {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

/**
 * Return presentation metadata for credit vs debit ledger entries.
 * @param {string} [type]
 */
export const getLedgerTypeMeta = (type) => {
  const isCredit =
    typeof type === "string" && type.trim().toLowerCase() === "credit";

  if (isCredit) {
    return {
      isCredit: true,
      label: "Credit",
      sign: "+",
      amountClass: "text-emerald-400",
      iconBoxClass:
        "bg-emerald-950/60 border border-emerald-800/50 text-emerald-400",
      badgeClass:
        "bg-emerald-950/60 text-emerald-300 border border-emerald-800/60",
    };
  }

  return {
    isCredit: false,
    label: "Debit",
    sign: "-",
    amountClass: "text-rose-400",
    iconBoxClass: "bg-rose-950/50 border border-rose-800/50 text-rose-400",
    badgeClass: "bg-rose-950/50 text-rose-300 border border-rose-800/60",
  };
};
