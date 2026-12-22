import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import PageSEO from "../../components/PageSeo/PageSEO";
import UserHeader from "../../components/user/UserHeader";
import WalletBalanceCard from "../../components/user/wallet/WalletBalanceCard";
import WalletTransactionLedger from "../../components/user/wallet/WalletTransactionLedger";
import WalletTopupModal from "../../components/user/wallet/WalletTopupModal";
import {
  getWalletCurrencyMeta,
  getWalletStatusMeta,
} from "../../components/user/wallet/walletFormatters";
import { useWalletBalance } from "../../hooks/api/useWallet";

const Wallet = () => {
  const navigate = useNavigate();
  const [topupModalOpen, setTopupModalOpen] = useState(false);

  const {
    data: wallet,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useWalletBalance();

  const currencyMeta = getWalletCurrencyMeta(wallet?.currency);
  const statusMeta = getWalletStatusMeta(wallet?.status);

  return (
    <>
      <PageSEO
        title="Wallet | Reset Music"
        description="Manage your wallet balance and currency."
        canonicalUrl="https://musicreset.com/wallet"
        noIndex={true}
      />

      <UserHeader />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 pb-24 md:pb-12 text-slate-100">
        {/* Clean Aligned Header */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Wallet
          </h1>

          <button
            type="button"
            onClick={() => navigate("/payment-history")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <span>Payment History</span>
            <FiArrowRight className="text-xs" />
          </button>
        </div>

        {/* Hero Balance / Currency Card */}
        <WalletBalanceCard
          wallet={wallet}
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          error={error}
          onRetry={refetch}
          onOpenTopup={() => setTopupModalOpen(true)}
        />

        {/* Minimal Aligned Info Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div className="rounded-lg border border-slate-800 bg-[#111622] px-4 py-3.5 flex items-center justify-between sm:block">
            <span className="text-xs text-slate-400">Currency</span>
            <p className="text-sm font-medium text-slate-100 sm:mt-1">
              {currencyMeta.code} ({currencyMeta.symbol})
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111622] px-4 py-3.5 flex items-center justify-between sm:block">
            <span className="text-xs text-slate-400">Payment Methods</span>
            <p className="text-sm font-medium text-slate-100 sm:mt-1">
              Razorpay, Stripe
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#111622] px-4 py-3.5 flex items-center justify-between sm:block">
            <span className="text-xs text-slate-400">Account Status</span>
            <p className="text-sm font-medium text-slate-100 sm:mt-1">
              {statusMeta.label}
            </p>
          </div>
        </div>

        {/* Transaction Ledger */}
        <div className="mt-4">
          <WalletTransactionLedger />
        </div>
      </div>

      <WalletTopupModal
        open={topupModalOpen}
        onClose={() => setTopupModalOpen(false)}
        walletCurrency={wallet?.currency}
      />
    </>
  );
};

export default Wallet;
