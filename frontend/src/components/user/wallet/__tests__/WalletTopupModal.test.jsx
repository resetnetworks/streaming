import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import WalletTopupModal from "../WalletTopupModal";
import { estimateWalletCredit, getTopupPresets } from "../walletFormatters";
import * as walletHooks from "../../../../hooks/api/useWallet";
import * as paymentHelpers from "../../../../utills/paymentHelpers";

vi.mock("../../../../hooks/api/useWallet", async () => {
  const actual = await vi.importActual("../../../../hooks/api/useWallet");
  return {
    ...actual,
    useInitiateWalletTopup: vi.fn(),
    useVerifyRazorpayTopup: vi.fn(),
    useVerifyStripeTopup: vi.fn(),
  };
});

vi.mock("../../../../utills/stripe", () => ({
  stripePromise: Promise.resolve({}),
}));

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }) => <div data-testid="stripe-elements">{children}</div>,
  CardElement: () => <div data-testid="stripe-card-element" />,
  useStripe: () => ({
    confirmCardPayment: vi.fn().mockResolvedValue({
      paymentIntent: { id: "pi_test_123", status: "succeeded" },
    }),
  }),
  useElements: () => ({
    getElement: () => ({}),
  }),
}));

const createMockStore = () =>
  configureStore({
    reducer: {
      auth: (
        state = {
          user: { _id: "user_1", name: "Alex", email: "alex@example.com" },
          isAuthenticated: true,
        }
      ) => state,
    },
  });

const renderWithStore = (ui) =>
  render(<Provider store={createMockStore()}>{ui}</Provider>);

describe("walletFormatters top-up helpers", () => {
  it("estimates FX conversion into USD wallet and returns currency presets", () => {
    expect(getTopupPresets("USD")).toEqual([5, 10, 25, 50]);
    expect(getTopupPresets("INR")).toEqual([100, 500, 1000, 2000]);

    expect(estimateWalletCredit(1000, "INR", "USD")).toEqual({
      amount: 10.61,
      currency: "USD",
      fxRate: 0.010607,
    });
    expect(estimateWalletCredit(25, "USD", "USD")).toEqual({
      amount: 25,
      currency: "USD",
      fxRate: 1,
    });
  });
});

describe("WalletTopupModal", () => {
  let initiateMock;
  let verifyRazorpayMock;
  let verifyStripeMock;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_RAZORPAY_KEY_ID", "rzp_test_key");

    initiateMock = vi.fn();
    verifyRazorpayMock = vi.fn().mockResolvedValue({ success: true });
    verifyStripeMock = vi.fn().mockResolvedValue({ success: true });

    walletHooks.useInitiateWalletTopup.mockReturnValue({
      mutateAsync: initiateMock,
      isPending: false,
    });
    walletHooks.useVerifyRazorpayTopup.mockReturnValue({
      mutateAsync: verifyRazorpayMock,
      isPending: false,
    });
    walletHooks.useVerifyStripeTopup.mockReturnValue({
      mutateAsync: verifyStripeMock,
      isPending: false,
    });

    vi.spyOn(paymentHelpers, "loadRazorpayScript").mockResolvedValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    delete window.Razorpay;
  });

  it("validates minimum top-up amount before calling backend", async () => {
    renderWithStore(
      <WalletTopupModal open onClose={vi.fn()} walletCurrency="USD" />
    );

    const input = screen.getByLabelText(/Amount \(USD\)/i);
    fireEvent.change(input, { target: { value: "0.5" } });
    fireEvent.submit(input.closest("form"));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(initiateMock).not.toHaveBeenCalled();
  });

  it("shows live FX preview when selecting INR for a USD wallet", () => {
    renderWithStore(
      <WalletTopupModal open onClose={vi.fn()} walletCurrency="USD" />
    );

    fireEvent.click(screen.getByRole("button", { name: "INR" }));
    fireEvent.click(screen.getByRole("button", { name: "₹1,000.00" }));

    const preview = screen.getByTestId("fx-conversion-preview");
    expect(preview.textContent).toContain("$10.61 USD");
  });

  it("completes Razorpay initiate, checkout handler, and verification", async () => {
    const onClose = vi.fn();

    initiateMock.mockResolvedValue({
      success: true,
      gateway: "razorpay",
      walletCurrency: "USD",
      order: { id: "order_rzp_1", amount: 1000, currency: "USD" },
    });

    let capturedOptions;
    window.Razorpay = function MockRazorpay(opts) {
      capturedOptions = opts;
      return {
        on: vi.fn(),
        open: () => {
          capturedOptions.handler({
            razorpay_order_id: "order_rzp_1",
            razorpay_payment_id: "pay_rzp_1",
            razorpay_signature: "sig_rzp_1",
          });
        },
      };
    };

    renderWithStore(
      <WalletTopupModal open onClose={onClose} walletCurrency="USD" />
    );

    fireEvent.click(screen.getByRole("button", { name: /Pay \$10\.00 with Razorpay/i }));

    await waitFor(() => {
      expect(initiateMock).toHaveBeenCalledWith({
        amount: 10,
        currency: "USD",
        gateway: "razorpay",
      });
    });

    await waitFor(() => {
      expect(verifyRazorpayMock).toHaveBeenCalledWith({
        razorpayOrderId: "order_rzp_1",
        razorpayPaymentId: "pay_rzp_1",
        razorpaySignature: "sig_rzp_1",
      });
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("initiates Stripe PaymentIntent and renders card confirmation step", async () => {
    const onClose = vi.fn();

    initiateMock.mockResolvedValue({
      success: true,
      gateway: "stripe",
      clientSecret: "pi_secret_123",
      paymentIntentId: "pi_test_123",
      transactionId: "txn_123",
      amount: 25,
      currency: "USD",
      walletCurrency: "USD",
      creditedAmount: 25,
    });

    renderWithStore(
      <WalletTopupModal open onClose={onClose} walletCurrency="USD" />
    );

    fireEvent.click(screen.getByRole("button", { name: "$25.00" }));
    fireEvent.click(screen.getByRole("button", { name: /Stripe/i }));
    fireEvent.click(screen.getByRole("button", { name: /Continue with Stripe/i }));

    await waitFor(() => {
      expect(initiateMock).toHaveBeenCalledWith({
        amount: 25,
        currency: "USD",
        gateway: "stripe",
      });
    });

    expect(await screen.findByTestId("stripe-card-element")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Pay \$25\.00/i }));

    await waitFor(() => {
      expect(verifyStripeMock).toHaveBeenCalledWith({
        paymentIntentId: "pi_test_123",
        transactionId: "txn_123",
      });
    });
  });
});
