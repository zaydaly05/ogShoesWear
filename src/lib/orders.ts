/** Order statuses in the words customers and the owner see. */
export const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Waiting for payment",
  pending: "New",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
  refunded: "Refunded"
};

/** What each status means for the customer. */
export const STATUS_HELP: Record<string, string> = {
  pending_payment: "We're waiting for your card payment to go through.",
  pending: "We've got your order and will call or message you to confirm it.",
  confirmed: "Your order is confirmed and we're getting it ready.",
  packed: "Your shoes are packed and waiting for the courier.",
  shipped: "Your shoes are on the way.",
  delivered: "Delivered. Enjoy your new pair.",
  cancelled: "This order was cancelled.",
  returned: "This order came back to us.",
  refunded: "This order was refunded."
};

export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s;

const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
const fmtDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });
export const formatDateTime = (iso: string) => fmt.format(new Date(iso));
export const formatDate = (iso: string) => fmtDay.format(new Date(iso));

export const ORDER_NUMBER = /^OG-\d{6}-[0-9A-F]{5}$/;
