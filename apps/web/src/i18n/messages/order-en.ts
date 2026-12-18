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
      message: "The payment deadline has passed. Create a new order to continue.",
    },
    CANCELLED: {
      title: "Order cancelled",
      message: "Could not create a charge on this method. Please try another method.",
    },
    FAILED: {
      title: "Delivery failed",
      message: "The item could not be delivered to the target account.",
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
  success: {
    title: "Done! Item delivered",
    message: "Your item has been sent to the target account.",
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
      "Enter the VA number above and confirm the recipient name Rusydani Diamond.",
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
    total: "Total",
  },
  reorder: "Place order again",
  sandbox: {
    badge: "TEST MODE",
    title: "Sandbox gateway simulation",
    hint: "Development only. Sends a signed webhook to the server.",
    payExact: "Simulate payment",
    payMismatch: "Wrong amount (ON_HOLD)",
    expire: "Expire",
    sending: "Sending…",
    error: "Simulation failed.",
  },
} satisfies Record<keyof typeof orderId, unknown> & Messages["order"];

export default orderEn;
