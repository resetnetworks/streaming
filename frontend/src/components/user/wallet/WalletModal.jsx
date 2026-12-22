import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MdClose } from "react-icons/md";
import { useWalletBalance } from "../../../hooks/api/useWallet";
import WalletBalanceCard from "./WalletBalanceCard";
import WalletTopupModal from "./WalletTopupModal";

const MotionDiv = motion.div;

/**
 * Clean quick-access Wallet Modal triggered from Header with smooth enter/exit animation.
 */
const WalletModal = ({ open, onClose, onOpenTopup }) => {
  const navigate = useNavigate();
  const [topupOpen, setTopupOpen] = useState(false);

  const {
    data: wallet,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useWalletBalance({
    enabled: Boolean(open || topupOpen),
  });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleOpenFullWallet = () => {
    onClose?.();
    navigate("/wallet");
  };

  const handleTopupOpen = () => {
    if (onOpenTopup) {
      onOpenTopup();
      return;
    }
    onClose?.();
    setTopupOpen(true);
  };

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && (
            <MotionDiv
              key="wallet-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
              }}
            >
              <MotionDiv
                key="wallet-modal-panel"
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: 8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-md rounded-lg border border-slate-800 bg-[#0D111A] p-5 shadow-2xl text-slate-100"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2
                    id="wallet-modal-title"
                    className="text-base font-semibold text-slate-50"
                  >
                    Wallet
                  </h2>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close wallet modal"
                    className="w-7 h-7 rounded-md bg-slate-800/80 hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                  >
                    <MdClose className="text-base" />
                  </button>
                </div>

                {/* Balance Card */}
                <WalletBalanceCard
                  wallet={wallet}
                  isLoading={isLoading}
                  isFetching={isFetching}
                  isError={isError}
                  error={error}
                  onRetry={refetch}
                  onOpenTopup={handleTopupOpen}
                  onOpenFullPage={handleOpenFullWallet}
                  compact
                />
              </MotionDiv>
            </MotionDiv>
          )}
        </AnimatePresence>,
        document.body
      )}

      {!onOpenTopup && (
        <WalletTopupModal
          open={topupOpen}
          onClose={() => setTopupOpen(false)}
          walletCurrency={wallet?.currency}
        />
      )}
    </>
  );
};

export default WalletModal;
