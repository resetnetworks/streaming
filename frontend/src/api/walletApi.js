// src/api/walletApi.js
import axios from "../utills/axiosInstance";

export const walletApi = {
  /**
   * Fetch the authenticated user's wallet balance and status.
   * @returns {Promise<{ walletId: string, balance: number, currency: string, status: string, autoTopup?: Object }>}
   */
  fetchBalance: async () => {
    const res = await axios.get("/v2/wallet/balance");
    return res.data?.data || res.data?.wallet || res.data;
  },

  /**
   * Fetch paginated wallet ledger/transaction history.
   * @param {Object} [params]
   * @param {number} [params.page=1]
   * @param {number} [params.limit=20]
   * @returns {Promise<{ entries: Array, pagination: { page: number, limit: number, total: number, totalPages: number } }>}
   */
  fetchTransactions: async ({ page = 1, limit = 20 } = {}) => {
    const res = await axios.get("/v2/wallet/transactions", {
      params: { page, limit },
    });
    return res.data?.data || res.data;
  },

  /**
   * Initiate a wallet top-up order via Razorpay or Stripe.
   * @param {Object} payload
   * @param {number} payload.amount
   * @param {string} [payload.currency="USD"]
   * @param {"razorpay"|"stripe"} [payload.gateway="razorpay"]
   */
  initiateTopup: async ({ amount, currency = "USD", gateway = "razorpay" }) => {
    const res = await axios.post("/v2/wallet/topup/initiate", {
      amount,
      currency,
      gateway,
    });
    return res.data?.data || res.data;
  },

  /**
   * Verify Razorpay top-up signature and credit wallet balance.
   */
  verifyRazorpayTopup: async ({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  }) => {
    const res = await axios.post("/v2/wallet/topup/verify-razorpay", {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });
    return res.data;
  },

  /**
   * Verify Stripe PaymentIntent status and credit wallet balance.
   */
  verifyStripeTopup: async ({ paymentIntentId, transactionId }) => {
    const res = await axios.post("/v2/wallet/topup/verify-stripe", {
      paymentIntentId,
      transactionId,
    });
    return res.data;
  },

  /**
   * Subscribe to an artist using wallet balance.
   */
  subscribeWithWallet: async ({
    artistId,
    cycle = "1m",
    currency = "USD",
    isTrial = false,
  }) => {
    const res = await axios.post(`/v2/wallet/subscribe/artist/${artistId}`, {
      cycle,
      currency,
      isTrial,
    });
    return res.data;
  },

  /**
   * Fetch user's renewal payment preference for an artist subscription.
   */
  getSubscriptionPreference: async (artistId) => {
    const res = await axios.get(`/subscriptions/artist/${artistId}/preference`);
    return res.data?.data || res.data;
  },

  /**
   * Update user's renewal payment source / fallback gateway preference.
   */
  updateSubscriptionPreference: async ({
    artistId,
    paymentSource,
    fallbackGateway,
    fallbackPaymentMethodId,
  }) => {
    const payload = {};
    if (paymentSource !== undefined) payload.paymentSource = paymentSource;
    if (fallbackGateway !== undefined) payload.fallbackGateway = fallbackGateway;
    if (fallbackPaymentMethodId !== undefined) {
      payload.fallbackPaymentMethodId = fallbackPaymentMethodId;
    }

    const res = await axios.put(
      `/subscriptions/artist/${artistId}/preference`,
      payload
    );
    return res.data;
  },

  /**
   * Create a Stripe SetupIntent for saving a fallback off-session payment method.
   */
  createSetupIntent: async () => {
    const res = await axios.post("/subscriptions/setup-intent");
    return res.data;
  },
};

export default walletApi;
