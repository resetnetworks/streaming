// src/hooks/api/useWallet.js
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { walletApi } from "../../api/walletApi";

export const walletKeys = {
  all: ["wallet"],
  balance: () => [...walletKeys.all, "balance"],
  transactionsList: () => [...walletKeys.all, "transactions"],
  transactions: (filters = { page: 1, limit: 20 }) => [
    ...walletKeys.transactionsList(),
    filters,
  ],
  preferences: () => [...walletKeys.all, "subscription-preference"],
  preference: (artistId) => [...walletKeys.preferences(), artistId],
};

/**
 * Fetch authenticated user's wallet balance and status.
 */
export const useWalletBalance = (options = {}) => {
  return useQuery({
    queryKey: walletKeys.balance(),
    queryFn: walletApi.fetchBalance,
    staleTime: 60 * 1000,
    ...options,
  });
};

/**
 * Fetch paginated wallet transaction history.
 */
export const useWalletTransactions = (
  filters = { page: 1, limit: 20 },
  options = {}
) => {
  const { page = 1, limit = 20 } = filters;

  return useQuery({
    queryKey: walletKeys.transactions({ page, limit }),
    queryFn: () => walletApi.fetchTransactions({ page, limit }),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    ...options,
  });
};

/**
 * Initiate a Razorpay or Stripe wallet top-up order.
 */
export const useInitiateWalletTopup = () => {
  return useMutation({
    mutationFn: walletApi.initiateTopup,
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to initiate wallet top-up";
      toast.error(msg);
    },
  });
};

/**
 * Verify Razorpay payment signature and refresh wallet balance + ledger.
 */
export const useVerifyRazorpayTopup = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: walletApi.verifyRazorpayTopup,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
      queryClient.invalidateQueries({ queryKey: walletKeys.transactionsList() });
      toast.success(data?.message || "Wallet credited successfully!");
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to verify Razorpay payment";
      toast.error(msg);
    },
  });
};

/**
 * Verify Stripe PaymentIntent and refresh wallet balance + ledger.
 */
export const useVerifyStripeTopup = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: walletApi.verifyStripeTopup,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
      queryClient.invalidateQueries({ queryKey: walletKeys.transactionsList() });
      toast.success(data?.message || "Wallet credited successfully!");
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to verify Stripe payment";
      toast.error(msg);
    },
  });
};

/**
 * Subscribe to an artist using wallet balance.
 */
export const useWalletSubscribe = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: walletApi.subscribeWithWallet,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: walletKeys.balance() });
      queryClient.invalidateQueries({ queryKey: walletKeys.transactionsList() });
      if (variables?.artistId) {
        queryClient.invalidateQueries({
          queryKey: walletKeys.preference(variables.artistId),
        });
      }
      queryClient.invalidateQueries({ queryKey: ["artists"] });
      toast.success(data?.message || "Subscription activated using wallet!");
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to subscribe using wallet";
      toast.error(msg);
    },
  });
};

/**
 * Fetch renewal payment preference for an artist subscription.
 */
export const useSubscriptionPreference = (artistId, options = {}) => {
  return useQuery({
    queryKey: walletKeys.preference(artistId),
    queryFn: () => walletApi.getSubscriptionPreference(artistId),
    enabled: Boolean(artistId),
    staleTime: 60 * 1000,
    ...options,
  });
};

/**
 * Update renewal payment source and/or fallback gateway preference.
 */
export const useUpdateSubscriptionPreference = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: walletApi.updateSubscriptionPreference,
    onSuccess: (data, variables) => {
      if (variables?.artistId) {
        queryClient.invalidateQueries({
          queryKey: walletKeys.preference(variables.artistId),
        });
      }
      toast.success(
        data?.message || "Subscription renewal preference updated!"
      );
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update subscription preference";
      toast.error(msg);
    },
  });
};

/**
 * Create a Stripe SetupIntent for saving a fallback card.
 */
export const useCreateSetupIntent = () => {
  return useMutation({
    mutationFn: walletApi.createSetupIntent,
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to initialize payment method setup";
      toast.error(msg);
    },
  });
};
