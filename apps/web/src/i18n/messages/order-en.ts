import type orderId from "./order-id";
import type { Messages } from "./id";

const orderEn = {
  metaTitle: "Order {invoice}",
  invoice: "Invoice",
  payBefore: "Pay before",
  autoUpdate: "This page updates automatically.",
  steps: {
    waiting: "Awaiting payment",
    paid: "Paid",
    processing: "Processing",
    done: "Completed",
  },
  processingNotes: ["Contacting game server…", "Sending item to your account…"],
  branch: {
    ON_HOLD: {
      title: "Payment on hold for verification",
      message: "The paid amount differs from the order total. Our team is reviewing this order.",
    },
    EXPIRED: {
      title: "Payment time expired",
      message: "The payment deadline has passed. Tap Pay again to get a new bill.",
    },
    CANCELLED: {
      title: "Order cancelled",
      message: "Could not create a charge on this method. Please try another method.",
    },
    FAILED: {
      title: "Delivery failed",
      message:
        "The item could not be delivered to the target account. Contact our support team for review and refund follow-up.",
      invalidTarget:
        "The target account ID or server was rejected by the supplier. Verify your account ID and contact support.",
    },
    REFUNDED: {
      title: "Refunded",
      message: "The payment has been refunded.",
    },
  },
  paid: {
    title: "Payment received",
    message: "Your payment has been received and queued for delivery.",
  },
  gameLogin: {
    title: "Send your login details to our admin",
    message:
      "This order needs access to your game account. Send the login details on WhatsApp with your order number so we can process it. Do not share them with any other number.",
    button: "Send via WhatsApp",
    noNumber:
      "The admin WhatsApp number is not available yet. Please use the contact at the bottom of the page.",
    waText: "Hello admin, I want to send the login details for order {invoice} ({item}).",
  },
  manualQueue: {
    title: "Being processed by our team",
    message: "Payment received. Our team is fulfilling this item manually in queue order.",
    position: "Queue #{pos}",
    slaLabel: "Target completion (SLA)",
    timeline: "Order progress",
  },
  timeline: {
    PAID: "Payment received",
    FULFILL_STARTED: "Dispatched to supplier",
    FULFILL_RETRY: "Retrying delivery",
    FULFILL_FAILED: "Delivery failed",
    FULFILL_SUCCESS: "Item delivered",
    MANUAL_QUEUED: "Entered manual queue",
    MANUAL_TASK_UPDATED: "In progress with operator",
    MANUAL_ON_HOLD: "Temporarily on hold",
    MANUAL_SUCCESS: "Manually completed",
    MANUAL_FAILED: "Manual processing failed",
    FULFILL_TIMEOUT_ALERT: "Awaiting supplier confirmation",
    OTHER: "Status update",
  },
  success: {
    badge: "Transaction successful",
    title: "Done! Item delivered",
    message: "Your item has been sent to the target account.",
    itemLabel: "Items received",
    pointsLabel: "Points earned",
    completedAt: "Completed at {time}",
    serialLabel: "Serial / reference",
    proofLabel: "Delivery proof",
    proofAlt: "Order completion proof",
    buyAgain: "Buy again",
  },
  qris: {
    scan: "Scan with any e-wallet or mobile banking app. Pay the exact amount.",
    download: "Download QR",
  },
  va: {
    number: "Virtual Account number",
    title: "How to pay via Virtual Account",
    mbanking: "Mobile banking",
    mbankingSteps: [
      "Open Transfer / Virtual Account in your mobile banking app.",
      "Enter the VA number above and confirm the recipient name Maple TopUp.",
      "Verify the amount and confirm with your PIN.",
    ],
    atm: "ATM",
    atmSteps: [
      "Select Other Transactions › Transfer › Virtual Account.",
      "Enter the VA number above and confirm payment.",
    ],
  },
  ewallet: {
    openApp: "Open {method} app",
    note: "Or scan the QR code beside this panel in your {method} app.",
  },
  retail: {
    codeLabel: "Payment code",
    note: "Show the payment code above to the cashier before it expires.",
  },
  details: {
    title: "Order details",
    game: "Game",
    product: "Item",
    account: "Account",
    method: "Method",
    subtotal: "Subtotal",
    fee: "Fee",
    discount: "Discount",
    pointsDiscount: "Points discount",
    total: "Total",
  },
  reorder: "Place order again",
  repay: {
    cta: "Pay again",
    sending: "Creating a new bill…",
    note: "The new bill keeps the same item, account and method at the current price.",
    error: 'We could not create a new bill. Please use "Place order again".',
  },
  contactCs: "Contact support",
  sandbox: {
    badge: "TEST MODE",
    title: "Sandbox gateway simulation",
    hint: "Development only. Sends a signed webhook to the server.",
    payExact: "Simulate payment",
    payMismatch: "Wrong amount (ON_HOLD)",
    expire: "Expire",
    fulfillTitle: "Sandbox supplier simulation",
    fulfillHint: "Triggers outbox dispatch or a signed supplier callback in development.",
    dispatchNow: "Run fulfillment now",
    callbackSuccess: "Supplier callback SUCCESS",
    callbackFail: "Supplier callback FAILED",
    sending: "Sending…",
    error: "Simulation failed.",
  },
  review: {
    submittedTitle: "Your review is live",
    title: "Write a review",
    subtitle: "Share your experience to help other buyers.",
    ratingLabel: "Choose star rating",
    starAria: "{n} stars",
    placeholder: "Write a short comment (max 300 characters)…",
    submit: "Submit review",
    submitting: "Submitting…",
    alreadyReviewed: "This order has already been reviewed.",
    error: "Could not save review. Please try again.",
  },
} satisfies Record<keyof typeof orderId, unknown> & Messages["order"];

export default orderEn;
