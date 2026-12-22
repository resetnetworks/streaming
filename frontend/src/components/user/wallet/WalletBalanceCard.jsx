import React from "react";
import { IoWalletOutline } from "react-icons/io5";
import {
  FiRefreshCw,
  FiPlus,
  FiArrowUpRight,
  FiAlertCircle,
} from "react-icons/fi";
import { toast } from "sonner";
import {
  formatWalletBalance,
  getWalletCurrencyMeta,
  getWalletStatusMeta,
  maskWalletId,
} from "./walletFormatters";

/**
 * Clean, minimal Balance and Currency card for Wallet page and Wallet modal.
 */
const WalletBalanceCard = ({
  wallet,
  isLoading = false,
  isFetching = false,
  isError = false,
  error,
  onRetry,
  onOpenTopup,
  onOpenFullPage,
  compact = false,
}) => {
  if (isLoading) {
    return (
      <div
        className={`rounded-lg border border-slate-800 bg-[#111622] ${
          compact ? "p-5" : "p-6"
        } animate-pulse`}
        aria-busy="true"
        aria-label="Loading wallet balance"
      >
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="h-4 w-28 rounded bg-slate-800" />
          <div className="h-5 w-20 rounded bg-slate-800" />
        </div>
        <div className="h-9 w-40 rounded bg-slate-800 mb-6" />
        <div className="flex gap-2.5">
          <div className="h-9 w-28 rounded-md bg-slate-800" />
          <div className="h-9 w-24 rounded-md bg-slate-800" />
        </div>
      </div>
    );
  }

  if (isError) {
    const errMsg =
      error?.response?.data?.message ||
      error?.message ||
      "Unable to load wallet.";

    return (
      <div
        className={`rounded-lg border border-red-900/50 bg-[#161217] ${
          compact ? "p-5" : "p-6"
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <FiAlertCircle className="text-red-400 text-lg mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Wallet unavailable
              </h3>
              <p className="text-xs text-slate-400 mt-1">{errMsg}</p>
            </div>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition-colors cursor-pointer flex-shrink-0"
            >
              <FiRefreshCw className={isFetching ? "animate-spin" : ""} />
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const currencyMeta = getWalletCurrencyMeta(wallet?.currency);
  const statusMeta = getWalletStatusMeta(wallet?.status);
  const formattedBalance = formatWalletBalance(
    wallet?.balance ?? 0,
    currencyMeta.code
  );
  const walletRef = maskWalletId(wallet?.walletId);
  const isInactive =
    typeof wallet?.status === "string" &&
    wallet.status.trim().toLowerCase() !== "active";

  const handleTopupClick = () => {
    if (isInactive) {
      toast.error(
        `Wallet is ${statusMeta.label.toLowerCase()}. Top-up disabled.`
      );
      return;
    }

    if (onOpenTopup) {
      onOpenTopup();
    } else {
      toast.info("Top-Up flow will be enabled in the next step.");
    }
  };

  return (
    <div
      className={`rounded-lg border border-slate-800 bg-[#111622] ${
        compact ? "p-5" : "p-6"
      }`}
    >
      {/* Top Bar: Label + Badges */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-slate-400">
          <IoWalletOutline className="text-base text-slate-300" />
          <span className="text-xs font-medium uppercase tracking-wider">
            Wallet Balance
          </span>
          {walletRef && (
            <span className="text-[11px] font-mono text-slate-500">
              {walletRef}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700">
            {currencyMeta.code}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md text-xs font-medium ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Balance Figure */}
      <div className="mb-6">
        <div
          className={`${
            compact ? "text-3xl" : "text-3xl sm:text-4xl"
          } font-semibold tracking-tight text-slate-50 tabular-nums`}
          data-testid="wallet-balance-amount"
        >
          {formattedBalance}
        </div>
        <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
          <span>{currencyMeta.name}</span>
          {wallet?.autoTopup?.enabled && (
            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
              Auto Top-Up
            </span>
          )}
        </div>
      </div>

      {/* Aligned Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleTopupClick}
            disabled={isInactive}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-100 hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <FiPlus className="text-sm" />
            <span>Add Money</span>
          </button>

          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={isFetching}
              aria-label="Refresh wallet balance"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              <FiRefreshCw className={isFetching ? "animate-spin" : ""} />
              <span>{isFetching ? "Refreshing" : "Refresh"}</span>
            </button>
          )}
        </div>

        {onOpenFullPage && (
          <button
            type="button"
            onClick={onOpenFullPage}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <span>Open Wallet</span>
            <FiArrowUpRight className="text-sm" />
          </button>
        )}
      </div>
    </div>
  );
};

export default WalletBalanceCard;
