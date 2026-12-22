import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import {
  Elements,
  CardElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { MdClose } from "react-icons/md";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiCheck,
  FiCreditCard,
  FiLock,
} from "react-icons/fi";
import { SiRazorpay } from "react-icons/si";
import { FaStripe } from "react-icons/fa";
import { toast } from "sonner";
import { selectCurrentUser } from "../../../features/auth/authSelectors";
import { stripePromise } from "../../../utills/stripe";
import { loadRazorpayScript } from "../../../utills/paymentHelpers";
import {
  useInitiateWalletTopup,
  useVerifyRazorpayTopup,
  useVerifyStripeTopup,
} from "../../../hooks/api/useWallet";
import {
  DEFAULT_WALLET_CURRENCY,
  SUPPORTED_TOPUP_CURRENCIES,
  estimateWalletCredit,
  formatWalletBalance,
  getTopupPresets,
  getWalletCurrencyMeta,
  normalizeCurrencyCode,
} from "./walletFormatters";

const MotionDiv = motion.div;

const STRIPE_CARD_OPTIONS = {
  style: {
    base: {
      color: "#f8fafc",
      fontSize: "14px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      "::placeholder": {
        color: "#94a3b8",
      },
    },
    invalid: {
      color: "#fb7185",
      iconColor: "#fb7185",
    },
  },
};

/**
 * Stripe CardElement confirmation sub-form used after PaymentIntent is initiated.
 */
const StripeCardConfirmForm = ({
  stripeSession,
  isVerifying,
  onBack,
  onVerifySuccess,
  onError,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [confirming, setConfirming] = useState(false);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!stripe || !elements || !stripeSession?.clientSecret || confirming) {
      return;
    }

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      onError?.("Card input is not ready yet.");
      return;
    }

    setConfirming(true);
    onError?.("");

    try {
      const { error: stripeError, paymentIntent } =
        await stripe.confirmCardPayment(stripeSession.clientSecret, {
          payment_method: { card: cardElement },
        });

      if (stripeError) {
        onError?.(stripeError.message || "Stripe card payment failed.");
        return;
      }

      if (paymentIntent?.status === "succeeded") {
        await onVerifySuccess({
          paymentIntentId: paymentIntent.id || stripeSession.paymentIntentId,
          transactionId: stripeSession.transactionId,
        });
      } else {
        onError?.(
          `Payment status is ${paymentIntent?.status || "incomplete"}. Please try again.`
        );
      }
    } catch (err) {
      onError?.(err?.message || "Failed to confirm Stripe payment.");
    } finally {
      setConfirming(false);
    }
  };

  const busy = confirming || isVerifying;

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      {/* Clean Aligned Summary with Stripe Method */}
      <div className="rounded-md border border-slate-700 bg-[#0B0F18] p-3.5 text-xs space-y-2">
        <div className="flex items-center justify-between text-slate-300">
          <span>Payment Method</span>
          <FaStripe
            aria-label="Stripe"
            className="text-2xl text-white"
          />
        </div>
        <div className="flex items-center justify-between text-slate-300 pt-2 border-t border-slate-800">
          <span>Amount</span>
          <span className="font-semibold text-white tabular-nums">
            {formatWalletBalance(stripeSession.amount, stripeSession.currency)}{" "}
            {stripeSession.currency}
          </span>
        </div>
        {stripeSession.currency !== stripeSession.walletCurrency && (
          <div className="flex items-center justify-between text-slate-300">
            <span>Wallet Credit</span>
            <span className="font-semibold text-emerald-400 tabular-nums">
              {formatWalletBalance(
                stripeSession.creditedAmount,
                stripeSession.walletCurrency
              )}{" "}
              {stripeSession.walletCurrency}
            </span>
          </div>
        )}
      </div>

      {/* Card Input */}
      <div>
        <label className="block text-xs font-medium text-slate-200 mb-2">
          Card Details
        </label>
        <div className="rounded-md border border-slate-500 bg-[#0B0F18] px-3.5 py-3 focus-within:border-slate-300 transition-colors">
          <CardElement options={STRIPE_CARD_OPTIONS} />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs sm:text-sm font-medium text-slate-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          <FiArrowLeft className="text-sm" />
          <span>Back</span>
        </button>

        <button
          type="submit"
          disabled={!stripe || busy}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-white hover:bg-slate-100 text-slate-950 text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
        >
          <FiCreditCard className="text-sm" />
          <span>
            {busy
              ? "Processing"
              : `Pay ${formatWalletBalance(stripeSession.amount, stripeSession.currency)}`}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 pt-1 text-xs text-slate-300">
        <FiLock className="text-xs text-slate-300" />
        <span>Secured by Stripe</span>
      </div>
    </form>
  );
};

/**
 * Add Money modal supporting USD base wallet, multi-currency FX preview, Razorpay, and Stripe.
 */
const WalletTopupModal = ({
  open,
  onClose,
  walletCurrency = DEFAULT_WALLET_CURRENCY,
}) => {
  const user = useSelector(selectCurrentUser);
  const targetWalletCurrency = normalizeCurrencyCode(walletCurrency);

  const [amountInput, setAmountInput] = useState("10");
  const [payCurrency, setPayCurrency] = useState(targetWalletCurrency);
  const [gateway, setGateway] = useState("razorpay");
  const [formError, setFormError] = useState("");
  const [stripeSession, setStripeSession] = useState(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  const { mutateAsync: initiateTopup, isPending: isInitiating } =
    useInitiateWalletTopup();
  const { mutateAsync: verifyRazorpay, isPending: isVerifyingRazorpay } =
    useVerifyRazorpayTopup();
  const { mutateAsync: verifyStripe, isPending: isVerifyingStripe } =
    useVerifyStripeTopup();

  useEffect(() => {
    if (open) {
      setPayCurrency(targetWalletCurrency);
      setAmountInput(targetWalletCurrency === "INR" ? "500" : "10");
      setFormError("");
      setStripeSession(null);
      setCheckoutBusy(false);
    }
  }, [open, targetWalletCurrency]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !checkoutBusy && !isVerifyingRazorpay && !isVerifyingStripe) {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, checkoutBusy, isVerifyingRazorpay, isVerifyingStripe]);

  const handleCurrencyChange = (nextCode) => {
    setPayCurrency(nextCode);
    setFormError("");
    const currentNum = Number(amountInput);
    if (!Number.isFinite(currentNum) || currentNum <= 0) {
      setAmountInput(nextCode === "INR" ? "500" : "10");
    } else if (nextCode === "INR" && currentNum < 100) {
      setAmountInput("500");
    } else if (nextCode !== "INR" && payCurrency === "INR" && currentNum >= 100) {
      setAmountInput("10");
    }
  };

  const validateAmount = () => {
    const trimmed = String(amountInput || "").trim();
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      return {
        valid: false,
        message: "Enter a valid amount with up to 2 decimal places.",
      };
    }

    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric) || numeric < 1) {
      return {
        valid: false,
        message: `Minimum top-up amount is ${formatWalletBalance(1, payCurrency)}.`,
      };
    }

    const maxAmount = payCurrency === "INR" ? 1000000 : 100000;
    if (numeric > maxAmount) {
      return {
        valid: false,
        message: `Maximum single top-up is ${formatWalletBalance(maxAmount, payCurrency)}.`,
      };
    }

    return { valid: true, amount: numeric };
  };

  const launchRazorpayCheckout = async (orderPayload) => {
    const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!razorpayKey) {
      setFormError("Razorpay key is not configured.");
      return;
    }

    const scriptReady = await loadRazorpayScript();
    if (!scriptReady || typeof window.Razorpay === "undefined") {
      setFormError("Unable to load Razorpay checkout. Please try again.");
      return;
    }

    const order = orderPayload?.order;
    if (!order?.id) {
      setFormError("Razorpay order creation failed.");
      return;
    }

    setCheckoutBusy(true);

    const options = {
      key: razorpayKey,
      amount: order.amount,
      currency: order.currency || payCurrency,
      name: "Reset Music",
      description: `Wallet Top-Up (${orderPayload.walletCurrency || targetWalletCurrency})`,
      order_id: order.id,
      prefill: {
        name: user?.name || "",
        email: user?.email || "",
        contact: user?.phone || "",
      },
      theme: {
        color: "#1E293B",
      },
      handler: async (response) => {
        try {
          await verifyRazorpay({
            razorpayOrderId: response.razorpay_order_id || order.id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          setCheckoutBusy(false);
          onClose?.();
        } catch (err) {
          setCheckoutBusy(false);
          setFormError(
            err?.response?.data?.message ||
              err?.message ||
              "Razorpay verification failed."
          );
        }
      },
      modal: {
        ondismiss: () => {
          setCheckoutBusy(false);
          toast.info("Top-up cancelled.");
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", (response) => {
      setCheckoutBusy(false);
      const failureReason =
        response?.error?.description || "Payment failed on Razorpay.";
      setFormError(failureReason);
    });
    rzp.open();
  };

  const handleProceed = async (e) => {
    e.preventDefault();
    setFormError("");

    const validation = validateAmount();
    if (!validation.valid) {
      setFormError(validation.message);
      return;
    }

    if (gateway === "stripe" && !stripePromise) {
      setFormError(
        "Stripe publishable key (VITE_STRIPE_PUBLISHABLE_KEY) is not configured."
      );
      return;
    }

    try {
      const result = await initiateTopup({
        amount: validation.amount,
        currency: payCurrency,
        gateway,
      });

      if (gateway === "razorpay") {
        await launchRazorpayCheckout(result);
        return;
      }

      if (gateway === "stripe") {
        if (!result?.clientSecret) {
          setFormError("Stripe checkout could not be initialized.");
          return;
        }
        setStripeSession({
          clientSecret: result.clientSecret,
          paymentIntentId: result.paymentIntentId,
          transactionId: result.transactionId,
          amount: result.amount ?? validation.amount,
          currency: result.currency || payCurrency,
          walletCurrency: result.walletCurrency || targetWalletCurrency,
          creditedAmount: result.creditedAmount ?? validation.amount,
        });
      }
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to initiate top-up."
      );
    }
  };

  const handleVerifyStripe = async ({ paymentIntentId, transactionId }) => {
    await verifyStripe({ paymentIntentId, transactionId });
    setStripeSession(null);
    onClose?.();
  };

  const presets = getTopupPresets(payCurrency);
  const currencyMeta = getWalletCurrencyMeta(payCurrency);
  const estimatedCredit = estimateWalletCredit(
    amountInput,
    payCurrency,
    targetWalletCurrency
  );
  const isCrossCurrency = payCurrency !== targetWalletCurrency;
  const busy =
    isInitiating || checkoutBusy || isVerifyingRazorpay || isVerifyingStripe;

  return createPortal(
    <AnimatePresence>
      {open && (
        <MotionDiv
          key="wallet-topup-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wallet-topup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              onClose?.();
            }
          }}
        >
          <MotionDiv
            key="wallet-topup-panel"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-lg border border-slate-600/80 bg-[#131926] p-5 sm:p-6 shadow-2xl text-slate-100"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h2
                  id="wallet-topup-title"
                  className="text-base font-semibold text-white"
                >
                  Add Money
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Wallet currency: {targetWalletCurrency}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !busy && onClose?.()}
                disabled={busy}
                aria-label="Close add money modal"
                className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                <MdClose className="text-base" />
              </button>
            </div>

            {/* Inline Error Banner */}
            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-red-900/60 bg-[#1B1217] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-red-300"
              >
                <FiAlertCircle className="text-red-400 text-sm mt-0.5 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Step 2: Stripe Card Form */}
            {stripeSession ? (
              stripePromise ? (
                <Elements
                  stripe={stripePromise}
                  options={{ clientSecret: stripeSession.clientSecret }}
                >
                  <StripeCardConfirmForm
                    stripeSession={stripeSession}
                    isVerifying={isVerifyingStripe}
                    onBack={() => {
                      setStripeSession(null);
                      setFormError("");
                    }}
                    onVerifySuccess={handleVerifyStripe}
                    onError={setFormError}
                  />
                </Elements>
              ) : null
            ) : (
              /* Step 1: Amount, Currency & Gateway */
              <form onSubmit={handleProceed} className="space-y-4">
                {/* Currency Selection */}
                <div>
                  <label
                    htmlFor="topup-currency"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Payment Currency
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {SUPPORTED_TOPUP_CURRENCIES.map((code) => {
                      const active = payCurrency === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleCurrencyChange(code)}
                          disabled={busy}
                          className={`py-2 px-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "bg-white border-white text-slate-950 shadow-sm"
                              : "bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 hover:border-slate-400 text-slate-100"
                          }`}
                        >
                          {code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Amount Input */}
                <div>
                  <label
                    htmlFor="topup-amount"
                    className="block text-xs font-medium text-slate-200 mb-1.5"
                  >
                    Amount ({payCurrency})
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-200">
                      {currencyMeta.symbol}
                    </span>
                    <input
                      id="topup-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (formError) setFormError("");
                      }}
                      disabled={busy}
                      placeholder="10.00"
                      className="w-full rounded-md border border-slate-500 bg-[#0B0F18] pl-8 pr-16 py-2.5 text-sm font-semibold text-white placeholder-slate-500 tabular-nums focus:outline-none focus:border-slate-300 disabled:opacity-60"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-300">
                      {payCurrency}
                    </span>
                  </div>

                  {/* Quick Presets */}
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(preset));
                          setFormError("");
                        }}
                        disabled={busy}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                          Number(amountInput) === preset
                            ? "bg-white border-white text-slate-950 font-semibold"
                            : "bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 hover:border-slate-400 text-slate-100"
                        }`}
                      >
                        {formatWalletBalance(preset, payCurrency)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cross-Currency FX Preview */}
                {isCrossCurrency && estimatedCredit && (
                  <div
                    data-testid="fx-conversion-preview"
                    className="rounded-md border border-slate-600/80 bg-[#0B0F18] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-300">
                      Converted Credit ({targetWalletCurrency})
                    </span>
                    <span className="font-semibold text-emerald-400 tabular-nums">
                      {formatWalletBalance(
                        estimatedCredit.amount,
                        estimatedCredit.currency
                      )}{" "}
                      {estimatedCredit.currency}
                    </span>
                  </div>
                )}

                {/* Gateway Selection */}
                <div>
                  <span className="block text-xs font-medium text-slate-200 mb-1.5">
                    Payment Method
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGateway("razorpay");
                        setFormError("");
                      }}
                      disabled={busy}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-md border text-xs sm:text-sm transition-colors cursor-pointer ${
                        gateway === "razorpay"
                          ? "bg-white border-white text-slate-950 font-semibold shadow-sm"
                          : "bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 hover:border-slate-400 text-slate-100 font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <SiRazorpay
                          className={`text-sm ${
                            gateway === "razorpay" ? "text-slate-900" : "text-slate-200"
                          }`}
                        />
                        Razorpay
                      </span>
                      {gateway === "razorpay" && (
                        <FiCheck className="text-xs text-slate-900" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGateway("stripe");
                        setFormError("");
                      }}
                      disabled={busy}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-md border text-xs sm:text-sm transition-colors cursor-pointer ${
                        gateway === "stripe"
                          ? "bg-white border-white text-slate-950 font-semibold shadow-sm"
                          : "bg-slate-800/90 hover:bg-slate-700 border-slate-600/80 hover:border-slate-400 text-slate-100 font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <FaStripe
                          className={`text-base ${
                            gateway === "stripe" ? "text-slate-900" : "text-slate-200"
                          }`}
                        />
                        Stripe
                      </span>
                      {gateway === "stripe" && (
                        <FiCheck className="text-xs text-slate-900" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-white hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer mt-2"
                >
                  <span>
                    {isVerifyingRazorpay
                      ? "Verifying Payment"
                      : busy
                      ? "Opening Checkout"
                      : gateway === "razorpay"
                      ? `Pay ${formatWalletBalance(Number(amountInput) || 0, payCurrency)} with Razorpay`
                      : `Continue with Stripe`}
                  </span>
                </button>
              </form>
            )}
          </MotionDiv>
        </MotionDiv>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default WalletTopupModal;
