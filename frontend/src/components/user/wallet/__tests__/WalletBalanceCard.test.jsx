import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import WalletBalanceCard from "../WalletBalanceCard";
import {
  formatWalletBalance,
  getWalletCurrencyMeta,
  getWalletStatusMeta,
  maskWalletId,
} from "../walletFormatters";

describe("walletFormatters", () => {
  it("formats INR, USD, and EUR wallet balances consistently with USD fallback", () => {
    expect(formatWalletBalance(1250, "INR")).toBe("₹1,250.00");
    expect(formatWalletBalance(42.5, "USD")).toBe("$42.50");
    expect(formatWalletBalance(99, "EUR")).toBe("€99.00");
    expect(formatWalletBalance(undefined, null)).toBe("$0.00");
  });

  it("normalizes currency metadata and formats wallet IDs without dots", () => {
    expect(getWalletCurrencyMeta("usd")).toEqual({
      code: "USD",
      name: "US Dollar",
      symbol: "$",
    });
    expect(maskWalletId("6aba147e890fd5a98db8ceaa")).toBe("ID B8CEAA");
    expect(maskWalletId("short")).toBe("short");
  });

  it("maps active and frozen statuses", () => {
    expect(getWalletStatusMeta("active").label).toBe("Active");
    expect(getWalletStatusMeta("frozen").label).toBe("Frozen");
  });
});

describe("WalletBalanceCard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders loading skeleton state", () => {
    render(<WalletBalanceCard isLoading />);
    expect(screen.getByLabelText("Loading wallet balance")).toBeTruthy();
  });

  it("renders error state and triggers retry", () => {
    const onRetry = vi.fn();
    render(
      <WalletBalanceCard
        isError
        error={{ message: "Network timeout" }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByText("Wallet unavailable")).toBeTruthy();
    expect(screen.getByText("Network timeout")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders active wallet balance, currency, and callbacks", () => {
    const onOpenTopup = vi.fn();
    const onOpenFullPage = vi.fn();
    const onRetry = vi.fn();

    render(
      <WalletBalanceCard
        wallet={{
          walletId: "wal_1234567890",
          balance: 750.25,
          currency: "INR",
          status: "active",
          autoTopup: { enabled: true },
        }}
        onRetry={onRetry}
        onOpenTopup={onOpenTopup}
        onOpenFullPage={onOpenFullPage}
      />
    );

    expect(screen.getByTestId("wallet-balance-amount").textContent).toBe(
      "₹750.25"
    );
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("Auto Top-Up")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /add money/i }));
    expect(onOpenTopup).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /open wallet/i }));
    expect(onOpenFullPage).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /refresh wallet balance/i })
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("disables Add Money when wallet is frozen", () => {
    render(
      <WalletBalanceCard
        wallet={{
          balance: 100,
          currency: "USD",
          status: "frozen",
        }}
      />
    );

    const addBtn = screen.getByRole("button", { name: /add money/i });
    expect(addBtn.disabled).toBe(true);
    expect(screen.getByText("Frozen")).toBeTruthy();
  });
});
