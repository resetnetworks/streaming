import React, { useState } from "react";
import {
  FiArrowDownLeft,
  FiArrowUpRight,
  FiAlertCircle,
  FiChevronLeft,
  FiChevronRight,
  FiInbox,
  FiRefreshCw,
} from "react-icons/fi";
import { useWalletTransactions } from "../../../hooks/api/useWallet";
import {
  formatLedgerDate,
  formatLedgerPurpose,
  formatWalletBalance,
  getLedgerTypeMeta,
} from "./walletFormatters";

const DEFAULT_PAGE_SIZE = 10;

/**
 * Paginated Credit/Debit Wallet Transaction Ledger with loading, empty, and error states.
 */
const WalletTransactionLedger = ({ initialLimit = DEFAULT_PAGE_SIZE }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(initialLimit);

  const {
    data,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useWalletTransactions({ page, limit });

  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const pagination = data?.pagination || {};
  const currentPage = Number(pagination.page) || page;
  const pageSize = Number(pagination.limit) || limit;
  const total = Number(pagination.total) || 0;
  const totalPages =
    Number(pagination.totalPages) ||
    (total === 0 ? 0 : Math.ceil(total / pageSize));

  const startItem = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem =
    total === 0 ? 0 : Math.min(currentPage * pageSize, total);

  const handleLimitChange = (e) => {
    const nextLimit = Number(e.target.value) || DEFAULT_PAGE_SIZE;
    setLimit(nextLimit);
    setPage(1);
  };

  const handlePrevPage = () => {
    if (currentPage > 1 && !isFetching) {
      setPage((prev) => Math.max(1, prev - 1));
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages && !isFetching) {
      setPage((prev) => prev + 1);
    }
  };

  return (
    <section
      aria-label="Wallet transaction ledger"
      className="rounded-lg border border-slate-800 bg-[#111622] p-5 sm:p-6"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            Transactions
          </h2>
          {!isLoading && !isError && (
            <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700 tabular-nums">
              {total}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ledger-page-size" className="sr-only">
            Rows per page
          </label>
          <select
            id="ledger-page-size"
            value={limit}
            onChange={handleLimitChange}
            disabled={isLoading}
            className="rounded-md bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-slate-500 cursor-pointer disabled:opacity-50"
          >
            <option value={10}>10 rows</option>
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
          </select>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isLoading || isFetching}
            aria-label="Refresh transactions"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FiRefreshCw className={isFetching ? "animate-spin" : ""} />
            <span>{isFetching && !isLoading ? "Syncing" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div
          className="rounded-md border border-slate-800 bg-[#0D111A] divide-y divide-slate-800/80 animate-pulse"
          aria-busy="true"
          aria-label="Loading transactions"
        >
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-4 py-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md bg-slate-800 flex-shrink-0" />
                <div className="space-y-2">
                  <div className="h-3.5 w-36 rounded bg-slate-800" />
                  <div className="h-3 w-24 rounded bg-slate-800" />
                </div>
              </div>
              <div className="space-y-2 text-right">
                <div className="h-3.5 w-20 rounded bg-slate-800 ml-auto" />
                <div className="h-3 w-16 rounded bg-slate-800 ml-auto" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && isError && (
        <div className="rounded-md border border-red-900/50 bg-[#161217] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <FiAlertCircle className="text-red-400 text-lg mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Failed to load transactions
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {error?.response?.data?.message ||
                    error?.message ||
                    "Unable to fetch wallet ledger."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <FiRefreshCw className={isFetching ? "animate-spin" : ""} />
              <span>Try again</span>
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && entries.length === 0 && (
        <div className="rounded-md border border-slate-800 bg-[#0D111A] py-10 px-4 text-center">
          <div className="w-10 h-10 rounded-md bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto mb-3 text-slate-400">
            <FiInbox className="text-lg" />
          </div>
          <p className="text-sm font-medium text-slate-200">
            No transactions yet
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Wallet credits and debits will appear here
          </p>
        </div>
      )}

      {/* Ledger Rows */}
      {!isLoading && !isError && entries.length > 0 && (
        <>
          <div
            className={`rounded-md border border-slate-800 bg-[#0D111A] divide-y divide-slate-800/80 transition-opacity ${
              isFetching && isPlaceholderData ? "opacity-70" : "opacity-100"
            }`}
          >
            {entries.map((entry, idx) => {
              const typeMeta = getLedgerTypeMeta(entry?.type);
              const purposeLabel = formatLedgerPurpose(entry?.purpose);
              const titleText =
                entry?.description && entry.description.trim()
                  ? entry.description.trim()
                  : purposeLabel;
              const formattedAmount = formatWalletBalance(
                entry?.amount ?? 0,
                entry?.currency
              );
              const hasBalanceAfter =
                entry?.balanceAfter !== undefined &&
                entry?.balanceAfter !== null;
              const formattedBalanceAfter = hasBalanceAfter
                ? formatWalletBalance(entry.balanceAfter, entry?.currency)
                : null;
              const rowKey =
                entry?._id ||
                entry?.idempotencyKey ||
                `${entry?.referenceId || "row"}-${idx}`;

              return (
                <div
                  key={rowKey}
                  data-testid="ledger-entry-row"
                  className="flex items-start sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-900/60 transition-colors"
                >
                  {/* Left: Direction Icon + Details */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${typeMeta.iconBoxClass}`}
                      aria-hidden="true"
                    >
                      {typeMeta.isCredit ? (
                        <FiArrowDownLeft className="text-base" />
                      ) : (
                        <FiArrowUpRight className="text-base" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {titleText}
                        </p>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-xs text-slate-400">
                        <span>{formatLedgerDate(entry?.createdAt)}</span>
                        {titleText !== purposeLabel && (
                          <span className="text-slate-500">{purposeLabel}</span>
                        )}
                        {entry?.referenceId && (
                          <span className="font-mono text-[11px] text-slate-500 truncate max-w-[160px] sm:max-w-[220px]">
                            Ref {entry.referenceId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Signed Amount + Closing Balance */}
                  <div className="text-right flex-shrink-0 tabular-nums">
                    <p
                      className={`text-sm font-semibold ${typeMeta.amountClass}`}
                    >
                      {typeMeta.sign}
                      {formattedAmount}
                    </p>
                    {formattedBalanceAfter && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Bal {formattedBalanceAfter}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-400">
            <span className="tabular-nums">
              Showing {startItem}-{endItem} of {total}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={currentPage <= 1 || isFetching}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FiChevronLeft className="text-sm" />
                <span>Previous</span>
              </button>

              <span className="px-2 tabular-nums text-slate-300">
                Page {currentPage} of {Math.max(1, totalPages)}
              </span>

              <button
                type="button"
                onClick={handleNextPage}
                disabled={currentPage >= totalPages || isFetching}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <FiChevronRight className="text-sm" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default WalletTransactionLedger;
