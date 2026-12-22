import React from "react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import WalletTransactionLedger from "../WalletTransactionLedger";
import {
  formatLedgerDate,
  formatLedgerPurpose,
  getLedgerTypeMeta,
} from "../walletFormatters";
import * as walletHooks from "../../../../hooks/api/useWallet";

vi.mock("../../../../hooks/api/useWallet", async () => {
  const actual = await vi.importActual("../../../../hooks/api/useWallet");
  return {
    ...actual,
    useWalletTransactions: vi.fn(),
  };
});

describe("ledger formatters", () => {
  it("maps known wallet purposes and custom snake_case values", () => {
    expect(formatLedgerPurpose("wallet_funding")).toBe("Wallet Top-Up");
    expect(formatLedgerPurpose("artist_subscription")).toBe(
      "Artist Subscription"
    );
    expect(formatLedgerPurpose("manual_credit")).toBe("Manual Credit");
    expect(formatLedgerPurpose()).toBe("Transaction");
  });

  it("formats dates safely and maps credit/debit styles", () => {
    expect(formatLedgerDate(null)).toBe("—");
    expect(formatLedgerDate("invalid")).toBe("—");
    expect(formatLedgerDate("2026-12-22T10:00:00.000Z")).not.toBe("—");

    expect(getLedgerTypeMeta("credit").sign).toBe("+");
    expect(getLedgerTypeMeta("credit").label).toBe("Credit");
    expect(getLedgerTypeMeta("debit").sign).toBe("-");
    expect(getLedgerTypeMeta("debit").label).toBe("Debit");
  });
});

describe("WalletTransactionLedger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders loading skeleton state", () => {
    walletHooks.useWalletTransactions.mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      isPlaceholderData: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<WalletTransactionLedger />);
    expect(screen.getByLabelText("Loading transactions")).toBeTruthy();
  });

  it("renders error state and triggers refetch on retry", () => {
    const refetch = vi.fn();
    walletHooks.useWalletTransactions.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isPlaceholderData: false,
      isError: true,
      error: { message: "Server unavailable" },
      refetch,
    });

    render(<WalletTransactionLedger />);
    expect(screen.getByText("Failed to load transactions")).toBeTruthy();
    expect(screen.getByText("Server unavailable")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders empty state when no entries exist", () => {
    walletHooks.useWalletTransactions.mockReturnValue({
      data: {
        entries: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      },
      isLoading: false,
      isFetching: false,
      isPlaceholderData: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });

    render(<WalletTransactionLedger />);
    expect(screen.getByText("No transactions yet")).toBeTruthy();
  });

  it("renders credit/debit entries and supports pagination and page size changes", () => {
    const refetch = vi.fn();
    walletHooks.useWalletTransactions.mockImplementation(({ page, limit }) => ({
      data: {
        entries: [
          {
            _id: `entry-1-${page}`,
            type: "credit",
            amount: 500,
            currency: "INR",
            balanceAfter: 750,
            purpose: "wallet_funding",
            referenceId: "pay_RZP123",
            description: "Razorpay Wallet Top-Up",
            createdAt: "2026-12-22T08:00:00.000Z",
          },
          {
            _id: `entry-2-${page}`,
            type: "debit",
            amount: 199,
            currency: "INR",
            balanceAfter: 551,
            purpose: "artist_subscription",
            referenceId: "sub_ART456",
            description: "",
            createdAt: "2026-12-22T09:00:00.000Z",
          },
        ],
        pagination: {
          page,
          limit,
          total: 25,
          totalPages: Math.ceil(25 / limit),
        },
      },
      isLoading: false,
      isFetching: false,
      isPlaceholderData: false,
      isError: false,
      error: null,
      refetch,
    }));

    render(<WalletTransactionLedger />);

    expect(screen.getByText("Razorpay Wallet Top-Up")).toBeTruthy();
    expect(screen.getByText("+₹500.00")).toBeTruthy();
    expect(screen.getByText("Bal ₹750.00")).toBeTruthy();

    expect(screen.getByText("Artist Subscription")).toBeTruthy();
    expect(screen.getByText("-₹199.00")).toBeTruthy();
    expect(screen.getByText("Bal ₹551.00")).toBeTruthy();

    expect(screen.getByText("Showing 1-10 of 25")).toBeTruthy();
    expect(screen.getByText("Page 1 of 3")).toBeTruthy();

    const prevBtn = screen.getByRole("button", { name: /previous/i });
    const nextBtn = screen.getByRole("button", { name: /next/i });
    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    fireEvent.click(nextBtn);
    expect(walletHooks.useWalletTransactions).toHaveBeenLastCalledWith({
      page: 2,
      limit: 10,
    });
    expect(screen.getByText("Showing 11-20 of 25")).toBeTruthy();
    expect(screen.getByText("Page 2 of 3")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Rows per page"), {
      target: { value: "20" },
    });
    expect(walletHooks.useWalletTransactions).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
    });
  });
});
