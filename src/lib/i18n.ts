/*
 * Every word customers read, in English and Arabic.
 * Server code reads the visitor's language with getI18n() (src/lib/i18n-server.ts);
 * client components use useI18n() (src/components/I18nProvider.tsx).
 */

export type Locale = "en" | "ar";
export const LOCALES: Locale[] = ["en", "ar"];
export const LOCALE_COOKIE = "og-lang";
export const THEME_COOKIE = "og-theme";
export type Theme = "light" | "dark";

const en = {
  meta: {
    title: "OG Shoeswear by Osama Ghanem | Sneakers and everyday shoes online",
    description: "Shop sneakers, runners, basketball shoes and kids' shoes from Osama Ghanem Shoeswear. Secure card payments, cash on delivery, fast delivery and free 14-day returns.",
    shopTitle: "Shop all shoes",
    shopDescription: "Every sneaker, runner, basketball shoe and kids' shoe from OG Shoeswear, with live sizes and prices in EGP.",
    sizeTitle: "Size guide",
    sizeDescription: "Convert EU, UK and US shoe sizes and measure your foot at home.",
    helpTitle: "Help: delivery, returns and payment",
    helpDescription: "Delivery times, free 14-day returns, card and cash payment, and how to reach us.",
    aboutTitle: "About us",
    aboutDescription: "Why Osama Ghanem started OG Shoeswear.",
    signIn: "Sign in", checkout: "Check out", account: "My account", order: "Your order", payment: "Payment"
  },
  skip: "Skip to content",
  promo: (amount: string) => `Free delivery on orders over ${amount}. Returns are free within 14 days.`,
  header: {
    home: "OG Shoeswear home", byline: "by Osama Ghanem", openMenu: "Open menu", closeMenu: "Close menu",
    main: "Main", mobile: "Mobile", account: "My account", signIn: "Sign in", admin: "Admin",
    search: "Search shoes", saved: (n: number) => `Saved shoes, ${n}`,
    bag: (n: number) => `Open bag, ${n} ${n === 1 ? "item" : "items"}`,
    sizeGuide: "Size guide", help: "Help", about: "About us",
    toDark: "Switch to dark theme", toLight: "Switch to light theme",
    language: "العربية", languageLabel: "اعرض الموقع بالعربية"
  },
  footer: {
    tagline: "Sneakers and everyday shoes, delivered.", shop: "Shop", help: "Help", follow: "Follow",
    deliveryReturns: "Delivery, returns and payment", about: "About us", account: "My account", email: "Email us",
    legalNav: "Policies", returns: "Returns and refunds", privacy: "Privacy policy", terms: "Terms and conditions",
    legal: (year: number, name: string) => `© ${year} ${name}. All rights reserved. Card and wallet payments are processed securely by Kashier.`
  },
  cat: { all: "All shoes", lifestyle: "Lifestyle", running: "Running", basketball: "Basketball", kids: "Kids", sale: "Sale" } as Record<string, string>,
  gender: { men: "Men", women: "Women", unisex: "Unisex", kids: "Kids", all: "Everyone" } as Record<string, string>,
  badge: { Bestseller: "Bestseller", New: "New", Sale: "Sale", Kids: "Kids" } as Record<string, string>,
  price: { was: "Was ", now: ", now " },
  styles: (n: number) => `${n} ${n === 1 ? "style" : "styles"}`,
  hero: {
    title: "Stay original.",
    lede: "Sneakers, runners and everyday shoes picked by Osama Ghanem. Order today and get your pair in 2 to 4 days, with free returns if the fit isn't right.",
    shop: "Shop the collection", size: "Find your size",
    facts: [["Secure card payment", "powered by Kashier"], ["Cash on delivery", "available"], ["14 days", "to return"]] as [string, string][],
    pick: "Pick a colourway", choose: "Choose your size"
  },
  home: { byStyle: "Shop by style", popular: "Popular right now", seeAll: (n: number) => `See all ${n} styles` },
  promise: {
    title: "Order easy. Wear easy.",
    items: (free: string) => [
      ["Fast delivery", `Orders ship within 24 hours and arrive in 2 to 4 working days. Delivery is free over ${free}.`],
      ["Free 14-day returns", "If the fit is off, send them back unworn within 14 days for an exchange or a full refund."],
      ["Pay your way", "Pay by card or mobile wallet through Kashier, or pay in cash when your shoes arrive."],
      ["Checked by hand", "Every pair is inspected before it's packed, so it reaches you clean, boxed and ready to wear."]
    ] as [string, string][]
  },
  newsletter: {
    title: "Hear about new drops first", body: "One email when new pairs land. No spam, and you can unsubscribe in one click.",
    label: "Email address", button: "Sign up", invalid: "Enter a valid email address, like name@example.com.",
    done: "You're on the list. We'll email you when new pairs land."
  },
  sizes: {
    title: "Size guide", fit: "Our shoes fit true to size. If you're between two sizes, take the larger one.",
    measure: "Measure your foot at home",
    steps: ["Stand on a sheet of paper with your heel against a wall.", "Mark the tip of your longest toe on the paper.",
      "Measure from the wall to the mark in centimetres.", "Find that length in the table to get your size."],
    tableLabel: "Size conversion table", caption: "Shoe size conversion",
    cols: ["EU", "UK", "US men", "US women", "Foot length"], cm: "cm"
  },
  about: {
    title: "From Osama Ghanem", logoAlt: "OG Shoeswear logo",
    paras: ["OG started with a simple idea: good shoes shouldn't be hard to find or hard to buy. I pick every model in this shop myself, and I only stock pairs I'd wear.",
      "If you have a question about a size, a colour or your order, message us. A real person will answer."],
    signature: "Osama Ghanem, founder"
  },
  faq: {
    title: "Questions", pageTitle: "Help and questions",
    items: (email: string) => [
      { q: "How long does delivery take?", a: "We deliver to all 27 governorates in Egypt. Orders ship within 24 hours on working days and most arrive in 2 to 4 working days. The delivery fee depends on your governorate and is shown at checkout before you order. We'll call or message you before the courier comes." },
      { q: "How do I pay?", a: "Choose cash on delivery and pay the courier when your shoes arrive, or pay by card at checkout. All prices are in Egyptian pounds (EGP)." },
      { q: "Can I return or exchange a pair?", a: "Yes. Send shoes back unworn, in their original box, within 14 days of delivery. We'll exchange the size or refund you in full." },
      { q: "Are the shoes true to size?", a: "Yes. If you're between sizes, take the larger one.", link: { href: "/size-guide", label: "Open the size guide" } },
      { q: "Do I need an account to order?", a: "Yes. Sign in with your Google account before you check out. It takes a few seconds, fills in your details next time, and lets you follow every order and your saved shoes on any device.", link: { href: "/login", label: "Sign in with Google" } },
      { q: "What happens after I order?", a: "We call or message you to confirm, pack your pair and hand it to the courier. You can follow each step under My account." },
      { q: "How do I contact you?", a: `Email ${email} or message us on Instagram. We reply within one working day.` }
    ] as { q: string; a: string; link?: { href: string; label: string } }[]
  },
  shop: {
    title: "The collection", filter: "Filter by style", who: "Who it's for", sort: "Sort",
    sorts: { featured: "Featured", "price-asc": "Price: low to high", "price-desc": "Price: high to low", name: "Name" } as Record<string, string>,
    empty: "No shoes match these filters.", clear: "Clear filters",
    size: "Size", anySize: "Any size", sizeOpt: (n: number) => `EU ${n}`,
    emptySize: (n: number) => `Nothing in EU ${n} matches right now. Try another style or size, or check back soon.`,
    sizeGuide: "Not sure of your size?"
  },
  card: {
    view: (name: string, colour: string) => `View ${name}, ${colour}`,
    save: (name: string) => `Save ${name} to saved shoes`, unsave: (name: string) => `Remove ${name} from saved shoes`,
    colours: (name: string) => `${name} colours`
  },
  product: {
    home: "Home", shop: "Shop", breadcrumb: "Breadcrumb",
    colour: "Colour:", size: "Size (EU)", sizeGuide: "Size guide", eu: (s: number | string) => `EU ${s}`,
    soldOutSize: (s: number) => `EU ${s}, sold out`, soldOut: "Sold out", add: "Add to bag",
    chooseSize: "Choose a size to add this pair to your bag.",
    tooMany: (max: number, s: number) => `Only ${max} ${max === 1 ? "pair" : "pairs"} left in EU ${s}. Lower the quantity to add it.`,
    colourSoldOut: (c: string) => `${c} is sold out in every size. Try another colour.`,
    fewLeft: (n: number, s: number) => `Only ${n} left in EU ${s}.`, inStock: (s: number) => `In stock in EU ${s}.`,
    soldOutPicked: (s: number, c: string) => `EU ${s} is sold out in ${c}.`,
    colourSoldOutNotify: (c: string) => `${c} is sold out in every size. Choose your size to get a notification when it's back.`,
    notify: "Notify me when it's back", notifyOn: (s: number) => `We'll send you a notification when EU ${s} is back.`, notifyStop: "Stop",
    notifyIos: "On iPhone, tap Share, then Add to Home Screen. Open the site from your Home Screen and tap the button again.",
    notifyUnsupported: "This browser can't show notifications. Try Chrome or Safari on your phone.",
    notifyBlocked: "Notifications are blocked for this site. Allow them in your browser settings, then try again.",
    notifyTooMany: "You're already waiting on 30 sizes. Stop one to add another.",
    notifyFailed: "That didn't work. Try again.",
    pictured: (name: string, colour: string) => `${name} in ${colour}`,
    about: "About this shoe", details: "Details", delivery: "Delivery and returns",
    deliveryText: (free: string) => `Ships within 24 hours. Free delivery over ${free}. Free returns within 14 days if unworn.`,
    related: "You might also like",
    goneTitle: (name: string) => `${name} is no longer available`,
    goneBody: "We've stopped selling this shoe. Have a look at similar styles below.",
    goneMeta: (name: string) => `${name} (no longer available)`,
    shopCat: (cat: string) => `Shop ${cat.toLowerCase()}`,
    metaTitle: (name: string, cat: string) => `${name}, ${cat.toLowerCase()} shoes`
  },
  qty: { less: (n: string) => `Decrease quantity of ${n}`, more: (n: string) => `Increase quantity of ${n}` },
  bag: {
    title: "Your bag", saved: "Saved shoes", empty: "Your bag is empty.", browse: "Browse shoes",
    checkout: "Check out", signInCheckout: "Sign in to check out",
    freeMore: (amount: string) => `Add ${amount} more for free delivery.`, shipsFree: "Your order ships free.",
    remove: "Remove", gone: "No longer available. Remove it to check out.", view: (n: string) => `View ${n}`,
    close: (title: string) => `Close ${title.toLowerCase()}`, line: (colour: string, size: number) => `${colour}, EU ${size}`,
    savedEmpty: "Tap the heart on any shoe to save it here.",
    subtotal: "Subtotal", delivery: "Delivery", free: "Free", discount: "Discount", total: "Total", creditLine: (code: string) => `Store credit ${code}`,
    deliveryFrom: (amount: string) => `From ${amount}, set at checkout`, discountCode: (code: string) => `Discount (${code})`,
    added: (n: string) => `Added ${n} to your bag`, removed: (n: string) => `Removed ${n} from your bag`,
    wished: (n: string) => `Saved ${n}`, unwished: (n: string) => `Removed ${n} from saved shoes`
  },
  search: {
    label: "Search shoes", placeholder: "Search by name, style or colour", close: "Close search",
    hint: "Try \"running\", \"high\", \"kids\" or \"volt\".",
    none: (q: string) => `No shoes match "${q}". Try a style like running or lifestyle.`
  },
  checkout: {
    title: "Check out", pay: "How would you like to pay?",
    cod: "Cash on delivery", codText: "Pay the courier in cash when your shoes arrive.",
    card: "Pay now by card or wallet", cardText: "Visa, Mastercard, Meeza or mobile wallet, on Kashier's secure page.",
    contact: "Contact", name: "Full name", phone: "Mobile number", email: "Email", optional: "(optional)",
    address: "Delivery address", governorate: "Governorate", chooseGov: "Choose a governorate",
    city: "City or district", area: "Area", street: "Street, building and floor", notes: "Notes for the courier",
    save: "Save these details to my account for next time",
    signedInAs: (email: string) => `Ordering as ${email}`,
    busyCard: "Opening secure payment…", busyCod: "Placing your order…",
    submitCard: (total: string) => `Continue to pay ${total}`, submitCod: (total: string) => `Place order, pay ${total} on delivery`,
    secure: "You'll pay on Kashier's secure page, then come straight back here. We never see or store your card number.",
    summary: "Order summary", line: (colour: string, size: number, qty: number) => `${colour}, EU ${size}, qty ${qty}`,
    gone: "No longer available",
    goneError: (names: string[]) => `${names.join(", ")} ${names.length === 1 ? "is" : "are"} no longer available. Remove ${names.length === 1 ? "it" : "them"} from your bag to check out.`,
    fields: {
      name: "Enter your full name.", phone: "Enter an Egyptian mobile number, for example 010 1234 5678.",
      governorate: "Choose your governorate.", email: "Enter a valid email address.", city: "Enter your city.",
      address: "Enter your street, building and floor."
    } as Record<string, string>,
    emptyTitle: "Your bag is empty", emptyBody: "Add a pair to your bag to check out.",
    failed: "We couldn't place your order. Try again in a moment.",
    placed: "Order placed.", thanks: (name: string) => `Thanks, ${name}.`, number: "Your order number is",
    callYou: (phone: string, total: string) => `We'll call or message ${phone} to confirm before it ships. Pay the courier ${total} in cash when it arrives.`,
    whatsapp: "Send order on WhatsApp", track: "Track this order", keepShopping: "Keep shopping",
    waOrder: (id: string) => `Order ${id} (cash on delivery)`, waTotal: (t: string) => `Total: ${t}`,
    chooseGovFirst: "Choose your governorate", placeOrder: "Place order", continuePay: "Continue to payment",
    promoLabel: "Promo code", promoApply: "Apply", promoChecking: "Checking…", promoRemove: "Remove code",
    promoEmpty: "Enter a promo code.", promoOff: "Promo codes can't be checked right now. Try again in a moment.",
    promoApplied: (code: string) => `${code} is applied.`,
    promoMin: (code: string, amount: string) => `Add ${amount} more to your bag to use ${code}.`,
    creditLabel: "Gift card or store credit", creditApply: "Use", creditEmpty: "Enter the code, e.g. OG-AB12-CD34.",
    creditOff: "Codes can't be checked right now. Try again in a moment.",
    creditApplied: (code: string, used: string, left: string) => `${code}: ${used} used${left ? `, ${left} left on the code after this order` : ""}.`,
    creditYours: "Your store credit", creditUseThis: "Use",
    creditCovers: "Your store credit covers this order, so there's nothing to pay.",
    submitCredit: "Place order, paid with store credit",
    callYouPaid: (phone: string) => `We'll call or message ${phone} to confirm before it ships. It's paid with store credit, so there's nothing to pay the courier.`,
    agree: { start: "By placing your order you agree to our ", terms: "terms", and: " and ", returns: "returns policy", end: "." }
  },
  complete: {
    unconfirmedTitle: "We couldn't confirm this payment",
    unconfirmedBody: "If money left your account, don't pay again. Contact us and we'll check it for you:",
    back: "Back to checkout", paid: "Paid. Thank you.", thanks: (n: string) => `Thanks, ${n}.`,
    number: "Your order number is", received: (amount: string) => `We received ${amount} and will call or message you before the courier comes.`,
    keepShopping: "Keep shopping", processingTitle: "Your payment is processing",
    processing: "Some payment methods take a few minutes to confirm. We'll call or message you once it's through. You don't need to pay again.",
    backShop: "Back to the shop", failedTitle: "The payment didn't go through",
    failed: "Nothing was charged and your bag is still saved. Try another card or wallet, or choose cash on delivery.",
    track: "Track this order"
  },
  login: {
    title: "Sign in", checkoutTitle: "Sign in to check out",
    lede: "Sign in with Google to place orders, follow your deliveries and keep your saved shoes on every device.",
    checkoutLede: "You need an account to order. Sign in with Google and you'll come straight back to your bag. It takes a few seconds.",
    error: "We couldn't sign you in. Try again.",
    fine: "We only use your name and email from Google. We never post anything.",
    google: "Continue with Google", opening: "Opening Google…",
    unavailable: "Google sign-in isn't available right now. Try again in a moment."
  },
  account: {
    hi: (name: string) => (name ? `Hi, ${name}` : "Hi"), signedInAs: (e: string) => `Signed in as ${e}`,
    openAdmin: "Open admin", signOut: "Sign out", orders: "Your orders",
    noOrders: "No orders yet. Your orders show up here.", startShopping: "Start shopping",
    pairs: (n: number) => `${n} ${n === 1 ? "pair" : "pairs"}`,
    credit: "Your store credit", creditHow: "Use a code at checkout under \"Gift card or store credit\". What you don't spend stays on the code.",
    creditLeft: (left: string, of: string) => `${left} left of ${of}`, creditUntil: (d: string) => `Use by ${d}`,
    creditKind: (gift: boolean): string => (gift ? "Gift card" : "Refund credit"),
    saved: "Saved shoes", savedEmpty: "Tap the heart on any shoe to save it here.",
    details: "Your details", detailsNote: "We use these to fill in checkout for you.",
    name: "Name", phone: "Mobile number", size: "Your shoe size (EU)", notSet: "Not set",
    save: "Save details", saving: "Saving…", savedOk: "Details saved.",
    errSession: "Your session ended. Sign in again to save.", errName: "Enter your name.",
    errPhone: "Enter an Egyptian mobile number, for example 010 1234 5678.", errSize: "Choose your size from the list.",
    errSave: "We couldn't save your details. Try again."
  },
  orderPage: {
    title: (n: string) => `Order ${n}`, placedOn: (d: string) => `Placed ${d}`, progress: "Order progress", placed: "Placed",
    courier: "Courier", tracking: "tracking number", items: "Items", delivery: "Delivery", payment: "Payment",
    card: "Card or wallet (Kashier)", cod: "Cash on delivery", qty: (n: number) => `qty ${n}`,
    questions: "Questions about this order? Email us and include the order number."
  },
  status: {
    pending_payment: "Waiting for payment", pending: "New", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped",
    delivered: "Delivered", cancelled: "Cancelled", returned: "Returned", refunded: "Refunded"
  } as Record<string, string>,
  statusHelp: {
    pending_payment: "We're waiting for your card payment to go through.",
    pending: "We've got your order and will call or message you to confirm it.",
    confirmed: "Your order is confirmed and we're getting it ready.",
    packed: "Your shoes are packed and waiting for the courier.",
    shipped: "Your shoes are on the way.", delivered: "Delivered. Enjoy your new pair.",
    cancelled: "This order was cancelled.", returned: "This order came back to us.", refunded: "This order was refunded."
  } as Record<string, string>,
  notFound: { title: "Lost a shoe?", body: "We couldn't find that page. It may have moved, or the link may be wrong.", browse: "Browse all shoes" },
  reviews: {
    title: "Reviews",
    stars: (n: number) => `${n} out of 5 stars`,
    summary: (avg: string, n: number) => `${avg} out of 5, from ${n} ${n === 1 ? "review" : "reviews"}`,
    count: (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`,
    none: "No reviews yet. Customers who receive this shoe can review it.",
    verified: "Bought this shoe",
    anon: "OG customer",
    reply: "Reply from OG",
    fit: { runs_small: "Runs small", true_to_size: "True to size", runs_large: "Runs large" } as Record<string, string>,
    fitTitle: "How did it fit?",
    fitMost: (fit: string, n: number, total: number) => `${n} of ${total} say: ${fit.toLowerCase()}`,
    fitAdvice: {
      runs_small: "Most buyers say this runs small. Consider one size up.",
      true_to_size: "Most buyers say this fits true to size. Take your usual size.",
      runs_large: "Most buyers say this runs large. Consider one size down."
    } as Record<string, string>,
    fitBasis: (n: number) => `Based on ${n} reviews.`,
    write: "Review this shoe",
    edit: "Edit your review",
    rating: "Your rating",
    rate: (n: number) => `${n} ${n === 1 ? "star" : "stars"}`,
    comment: "Your review (optional)",
    commentHint: "What do you like? How is the comfort? Up to 1,000 characters.",
    send: "Send review",
    sending: "Sending…",
    sent: "Thanks. Your review shows here once we've checked it, usually within a day.",
    pending: "Your review is waiting to be checked. It shows here once it's approved.",
    approved: "Your review is live. Thank you.",
    hidden: "Your review wasn't published. You can edit it and send it again.",
    signIn: "Sign in to review this shoe",
    notYet: "You can review this shoe once your order of it is delivered.",
    pickRating: "Choose from 1 to 5 stars.",
    failed: "Your review didn't send. Try again.",
    fromOrder: "Review"
  },
  updates: {
    button: "Get order updates on this phone",
    why: "We'll tell you when your order is confirmed, shipped and delivered. No texts, no emails.",
    on: "Order updates are on for this phone.",
    ios: "On iPhone, tap Share, then Add to Home Screen. Open the site from your Home Screen to turn on updates.",
    blocked: "Notifications are blocked for this site. Allow them in your browser settings to get updates.",
    unsupported: "This browser can't show notifications. You can always check your order here.",
    failed: "That didn't work. Try again."
  },
  errors: {
    CARD_REQUIRED: "We can't take cash on delivery for this order. Choose Pay by card, or message us on WhatsApp.",
    SIGN_IN_REQUIRED: "Sign in to place your order.",
    EMPTY_BAG: "Your bag is empty.",
    TOO_MANY_LINES: "That is a lot of different pairs for one order. Split it into two orders.",
    INVALID_PHONE: "Enter an Egyptian mobile number, for example 010 1234 5678.",
    MISSING_DETAILS: "Fill in your name, governorate, city and address.",
    RATE_LIMITED: "You've placed several orders in the last hour. Call or message us and we'll help you finish this one.",
    INVALID_QTY: "Check the quantities in your bag and try again.",
    UNAVAILABLE: "A shoe in your bag is no longer available. Remove it and try again.",
    INVALID_PROMO: "That promo code isn't valid.",
    CREDIT_INVALID: "That gift card or credit code isn't valid.", CREDIT_EXPIRED: "That code has expired.",
    CREDIT_EMPTY: "There's no balance left on that code.",
    PROMO_USED_UP: "That promo code has been fully used.",
    PROMO_MIN_SPEND: "Your bag doesn't reach the minimum spend for that promo code.",
    PROMO_ALREADY_USED: "You've already used that promo code.",
    INVALID_METHOD: "Choose how you'd like to pay.",
    offline: "Ordering is offline for a moment. Please try again shortly.",
    unreadable: "We couldn't read your order. Refresh the page and try again.",
    cardOff: "Card payment isn't available right now. Choose cash on delivery, or try again later.",
    emailCard: "Enter your email so we can send your card receipt.",
    emailBad: "Enter a valid email, or leave it empty.",
    cardStart: "We couldn't open the card payment page. Nothing was charged. Try again, or choose cash on delivery.",
    soldOut: (name: string, size: number) => `${name} in EU ${size} just sold out or has fewer pairs left than you asked for. Change the size or quantity and try again.`,
    soldOutAny: "One of your sizes just sold out. Check your bag and try again.",
    badItem: "Your bag has an item we couldn't read.",
    colourAgain: (n: string) => `Choose a colour for ${n} again.`,
    sizeAgain: (n: string) => `Choose a size for ${n} again.`,
    qtyRange: (n: string, max: number) => `Quantity for ${n} must be between 1 and ${max}.`
  },
  governorates: {} as Record<string, string>
};

export type Dict = typeof en;

const ar: Dict = {
  meta: {
    title: "OG Shoeswear من أسامة غانم | سنيكرز وأحذية يومية أونلاين",
    description: "تسوّق السنيكرز وأحذية الجري وكرة السلة وأحذية الأطفال من Osama Ghanem Shoeswear. دفع آمن بالبطاقة، والدفع عند الاستلام، وتوصيل سريع، وإرجاع مجاني خلال 14 يومًا.",
    shopTitle: "كل الأحذية",
    shopDescription: "كل السنيكرز وأحذية الجري وكرة السلة والأطفال من OG Shoeswear، بالمقاسات المتاحة والأسعار بالجنيه المصري.",
    sizeTitle: "دليل المقاسات",
    sizeDescription: "حوّل مقاسات الأحذية الأوروبية والبريطانية والأمريكية، وقِس قدمك في البيت.",
    helpTitle: "المساعدة: التوصيل والإرجاع والدفع",
    helpDescription: "مواعيد التوصيل، والإرجاع المجاني خلال 14 يومًا، والدفع بالبطاقة أو نقدًا، وطرق التواصل معنا.",
    aboutTitle: "من نحن",
    aboutDescription: "لماذا بدأ أسامة غانم OG Shoeswear.",
    signIn: "تسجيل الدخول", checkout: "إتمام الطلب", account: "حسابي", order: "طلبك", payment: "الدفع"
  },
  skip: "انتقل إلى المحتوى",
  promo: (amount) => `توصيل مجاني للطلبات فوق ${amount}. الإرجاع مجاني خلال 14 يومًا.`,
  header: {
    home: "الصفحة الرئيسية لـ OG Shoeswear", byline: "من أسامة غانم", openMenu: "افتح القائمة", closeMenu: "أغلق القائمة",
    main: "الرئيسية", mobile: "القائمة", account: "حسابي", signIn: "تسجيل الدخول", admin: "الإدارة",
    search: "ابحث عن حذاء", saved: (n) => `الأحذية المحفوظة، ${n}`,
    bag: (n) => `افتح الحقيبة، ${n} ${n === 1 ? "قطعة" : "قطع"}`,
    sizeGuide: "دليل المقاسات", help: "المساعدة", about: "من نحن",
    toDark: "التبديل إلى الوضع الداكن", toLight: "التبديل إلى الوضع الفاتح",
    language: "English", languageLabel: "View the site in English"
  },
  footer: {
    tagline: "سنيكرز وأحذية يومية، توصل لحد بابك.", shop: "تسوّق", help: "المساعدة", follow: "تابعنا",
    deliveryReturns: "التوصيل والإرجاع والدفع", about: "من نحن", account: "حسابي", email: "راسلنا",
    legalNav: "السياسات", returns: "الإرجاع والاسترداد", privacy: "سياسة الخصوصية", terms: "الشروط والأحكام",
    legal: (year, name) => `© ${year} ${name}. جميع الحقوق محفوظة. تتم مدفوعات البطاقات والمحافظ بأمان عبر Kashier.`
  },
  cat: { all: "كل الأحذية", lifestyle: "كاجوال", running: "جري", basketball: "كرة سلة", kids: "أطفال", sale: "تخفيضات" },
  gender: { men: "رجالي", women: "حريمي", unisex: "للجميع", kids: "أطفال", all: "الكل" },
  badge: { Bestseller: "الأكثر مبيعًا", New: "جديد", Sale: "تخفيض", Kids: "أطفال" },
  price: { was: "كان ", now: "، الآن " },
  styles: (n) => (n === 1 ? "موديل واحد" : n === 2 ? "موديلان" : `${n} ${n <= 10 ? "موديلات" : "موديل"}`),
  hero: {
    title: "خليك أصلي.",
    lede: "سنيكرز وأحذية جري وأحذية يومية اختارها أسامة غانم بنفسه. اطلب اليوم واستلم حذاءك خلال 2 إلى 4 أيام، مع إرجاع مجاني لو المقاس مش مظبوط.",
    shop: "تسوّق المجموعة", size: "اعرف مقاسك",
    facts: [["دفع آمن بالبطاقة", "عبر Kashier"], ["الدفع عند الاستلام", "متاح"], ["14 يومًا", "للإرجاع"]],
    pick: "اختر اللون", choose: "اختر مقاسك"
  },
  home: { byStyle: "تسوّق حسب الستايل", popular: "الأكثر طلبًا الآن", seeAll: (n) => `شاهد كل الموديلات (${n})` },
  promise: {
    title: "اطلب بسهولة. البس براحتك.",
    items: (free) => [
      ["توصيل سريع", `نشحن الطلبات خلال 24 ساعة وتصل خلال 2 إلى 4 أيام عمل. التوصيل مجاني فوق ${free}.`],
      ["إرجاع مجاني خلال 14 يومًا", "لو المقاس مش مناسب، رجّع الحذاء بدون استخدام خلال 14 يومًا واستبدله أو استرد ثمنه بالكامل."],
      ["ادفع بطريقتك", "ادفع بالبطاقة أو المحفظة الإلكترونية عبر Kashier، أو نقدًا عند وصول طلبك."],
      ["مفحوص باليد", "كل زوج نفحصه قبل التغليف، علشان يوصلك نظيف وفي علبته وجاهز للبس."]
    ]
  },
  newsletter: {
    title: "اعرف الجديد قبل الكل", body: "رسالة واحدة لما توصل موديلات جديدة. بدون إزعاج، وتقدر تلغي الاشتراك بضغطة.",
    label: "البريد الإلكتروني", button: "اشترك", invalid: "اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com.",
    done: "تم تسجيلك. هنراسلك لما توصل موديلات جديدة."
  },
  sizes: {
    title: "دليل المقاسات", fit: "أحذيتنا مقاسها مضبوط. لو مقاسك بين مقاسين، اختر الأكبر.",
    measure: "قِس قدمك في البيت",
    steps: ["قف على ورقة وكعبك ملاصق للحائط.", "علّم على الورقة عند طرف أطول إصبع.",
      "قِس المسافة من الحائط إلى العلامة بالسنتيمتر.", "ابحث عن هذا الطول في الجدول لتعرف مقاسك."],
    tableLabel: "جدول تحويل المقاسات", caption: "تحويل مقاسات الأحذية",
    cols: ["أوروبي", "بريطاني", "أمريكي رجالي", "أمريكي حريمي", "طول القدم"], cm: "سم"
  },
  about: {
    title: "من أسامة غانم", logoAlt: "شعار OG Shoeswear",
    paras: ["بدأت OG بفكرة بسيطة: الحذاء الحلو لازم يكون سهل تلاقيه وسهل تشتريه. بختار كل موديل في المحل بنفسي، ومش بعرض غير الأحذية اللي ممكن ألبسها.",
      "لو عندك سؤال عن مقاس أو لون أو طلبك، راسلنا. هيرد عليك شخص حقيقي."],
    signature: "أسامة غانم، المؤسس"
  },
  faq: {
    title: "أسئلة شائعة", pageTitle: "المساعدة والأسئلة",
    items: (email) => [
      { q: "التوصيل بياخد قد إيه؟", a: "بنوصّل لكل محافظات مصر الـ27. بنشحن خلال 24 ساعة في أيام العمل، وأغلب الطلبات توصل خلال 2 إلى 4 أيام عمل. رسوم التوصيل حسب محافظتك وبتظهر عند إتمام الطلب قبل ما تأكده. هنتصل بيك أو نبعتلك رسالة قبل ما المندوب يوصل." },
      { q: "أدفع إزاي؟", a: "اختار الدفع عند الاستلام وادفع للمندوب لما يوصل طلبك، أو ادفع بالبطاقة وأنت بتطلب. كل الأسعار بالجنيه المصري." },
      { q: "أقدر أرجّع أو أبدّل؟", a: "أيوه. رجّع الحذاء بدون استخدام وفي علبته الأصلية خلال 14 يومًا من الاستلام، وهنبدّل المقاس أو نرجّعلك فلوسك كاملة." },
      { q: "المقاسات مضبوطة؟", a: "أيوه. لو مقاسك بين مقاسين، اختار الأكبر.", link: { href: "/size-guide", label: "افتح دليل المقاسات" } },
      { q: "محتاج حساب علشان أطلب؟", a: "أيوه. سجّل دخولك بحساب جوجل قبل إتمام الطلب. بياخد ثواني، وبيملأ بياناتك المرة الجاية، وبيخليك تتابع كل طلباتك وأحذيتك المحفوظة من أي جهاز.", link: { href: "/login", label: "سجّل الدخول بجوجل" } },
      { q: "إيه اللي بيحصل بعد ما أطلب؟", a: "هنتصل بيك أو نبعتلك رسالة للتأكيد، ونغلّف طلبك ونسلّمه للمندوب. تقدر تتابع كل خطوة من صفحة حسابي." },
      { q: "أتواصل معاكم إزاي؟", a: `راسلنا على ${email} أو على إنستجرام. بنرد خلال يوم عمل واحد.` }
    ]
  },
  shop: {
    title: "المجموعة", filter: "فلتر حسب الستايل", who: "لمين", sort: "الترتيب",
    sorts: { featured: "المميز", "price-asc": "السعر: من الأقل للأعلى", "price-desc": "السعر: من الأعلى للأقل", name: "الاسم" },
    empty: "مفيش أحذية مطابقة للفلاتر دي.", clear: "امسح الفلاتر",
    size: "المقاس", anySize: "كل المقاسات", sizeOpt: (n) => `مقاس ${n}`,
    emptySize: (n) => `مفيش حاجة متاحة مقاس ${n} دلوقتي. جرّب ستايل أو مقاس تاني، أو ارجع بعدين.`,
    sizeGuide: "مش متأكد من مقاسك؟"
  },
  card: {
    view: (name, colour) => `اعرض ${name}، ${colour}`,
    save: (name) => `احفظ ${name}`, unsave: (name) => `احذف ${name} من المحفوظات`,
    colours: (name) => `ألوان ${name}`
  },
  product: {
    home: "الرئيسية", shop: "المتجر", breadcrumb: "مسار التنقل",
    colour: "اللون:", size: "المقاس (أوروبي)", sizeGuide: "دليل المقاسات", eu: (s) => `مقاس ${s}`,
    soldOutSize: (s) => `مقاس ${s}، نفد`, soldOut: "نفد", add: "أضف إلى الحقيبة",
    chooseSize: "اختر مقاسًا علشان تضيف الحذاء للحقيبة.",
    tooMany: (max, s) => `فاضل ${max} بس في مقاس ${s}. قلّل الكمية علشان تضيفه.`,
    colourSoldOut: (c) => `لون ${c} نفد في كل المقاسات. جرّب لون تاني.`,
    fewLeft: (n, s) => `فاضل ${n} بس في مقاس ${s}.`, inStock: (s) => `متوفر في مقاس ${s}.`,
    soldOutPicked: (s, c) => `مقاس ${s} نفد في لون ${c}.`,
    colourSoldOutNotify: (c) => `لون ${c} نفد في كل المقاسات. اختر مقاسك علشان نبلّغك لما يرجع.`,
    notify: "بلّغني لما يرجع", notifyOn: (s) => `هنبعتلك إشعار أول ما مقاس ${s} يرجع.`, notifyStop: "إلغاء",
    notifyIos: "على الآيفون: اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية. افتح الموقع من الشاشة الرئيسية واضغط الزرار تاني.",
    notifyUnsupported: "المتصفح ده مش بيدعم الإشعارات. جرّب كروم أو سفاري على موبايلك.",
    notifyBlocked: "الإشعارات مقفولة للموقع ده. اسمح بيها من إعدادات المتصفح وجرّب تاني.",
    notifyTooMany: "إنت مستني 30 مقاس بالفعل. ألغِ واحد علشان تضيف غيره.",
    notifyFailed: "حصلت مشكلة. جرّب تاني.",
    pictured: (name, colour) => `${name} باللون ${colour}`,
    about: "عن الحذاء", details: "التفاصيل", delivery: "التوصيل والإرجاع",
    deliveryText: (free) => `يُشحن خلال 24 ساعة. توصيل مجاني فوق ${free}. إرجاع مجاني خلال 14 يومًا لو لم يُستخدم.`,
    related: "ممكن يعجبك كمان",
    goneTitle: (name) => `${name} لم يعد متاحًا`,
    goneBody: "وقفنا بيع الحذاء ده. شوف موديلات مشابهة تحت.",
    goneMeta: (name) => `${name} (غير متاح)`,
    shopCat: (cat) => `تسوّق ${cat}`,
    metaTitle: (name, cat) => `${name}، أحذية ${cat}`
  },
  qty: { less: (n) => `قلّل كمية ${n}`, more: (n) => `زوّد كمية ${n}` },
  bag: {
    title: "حقيبتك", saved: "الأحذية المحفوظة", empty: "حقيبتك فاضية.", browse: "تصفّح الأحذية",
    checkout: "إتمام الطلب", signInCheckout: "سجّل الدخول لإتمام الطلب",
    freeMore: (amount) => `أضف ${amount} كمان للتوصيل المجاني.`, shipsFree: "طلبك هيتوصل مجانًا.",
    remove: "احذف", gone: "لم يعد متاحًا. احذفه علشان تكمل الطلب.", view: (n) => `اعرض ${n}`,
    close: (title) => `أغلق ${title}`, line: (colour, size) => `${colour}، مقاس ${size}`,
    savedEmpty: "اضغط على القلب في أي حذاء علشان تحفظه هنا.",
    subtotal: "المجموع الفرعي", delivery: "التوصيل", free: "مجاني", discount: "الخصم", total: "الإجمالي", creditLine: (code) => `رصيد المتجر ${code}`,
    deliveryFrom: (amount) => `من ${amount}، يتحدد عند إتمام الطلب`, discountCode: (code) => `الخصم (${code})`,
    added: (n) => `تمت إضافة ${n} إلى حقيبتك`, removed: (n) => `تم حذف ${n} من حقيبتك`,
    wished: (n) => `تم حفظ ${n}`, unwished: (n) => `تم حذف ${n} من المحفوظات`
  },
  search: {
    label: "ابحث عن حذاء", placeholder: "ابحث بالاسم أو الستايل أو اللون", close: "أغلق البحث",
    hint: "جرّب \"جري\" أو \"أطفال\" أو \"كاجوال\".",
    none: (q) => `مفيش أحذية مطابقة لـ"${q}". جرّب ستايل زي جري أو كاجوال.`
  },
  checkout: {
    title: "إتمام الطلب", pay: "تحب تدفع إزاي؟",
    cod: "الدفع عند الاستلام", codText: "ادفع للمندوب نقدًا لما يوصل طلبك.",
    card: "ادفع الآن بالبطاقة أو المحفظة", cardText: "فيزا، ماستركارد، ميزة أو محفظة إلكترونية، على صفحة Kashier الآمنة.",
    contact: "بيانات التواصل", name: "الاسم بالكامل", phone: "رقم الموبايل", email: "البريد الإلكتروني", optional: "(اختياري)",
    address: "عنوان التوصيل", governorate: "المحافظة", chooseGov: "اختر المحافظة",
    city: "المدينة أو الحي", area: "المنطقة", street: "الشارع والعمارة والدور", notes: "ملاحظات للمندوب",
    save: "احفظ البيانات دي في حسابي للمرة الجاية",
    signedInAs: (email) => `بتطلب باسم ${email}`,
    busyCard: "جاري فتح صفحة الدفع الآمنة…", busyCod: "جاري تسجيل طلبك…",
    submitCard: (total) => `كمّل لدفع ${total}`, submitCod: (total) => `أكّد الطلب، وادفع ${total} عند الاستلام`,
    secure: "هتدفع على صفحة Kashier الآمنة وترجع هنا على طول. إحنا عمرنا ما بنشوف أو نحتفظ برقم بطاقتك.",
    summary: "ملخص الطلب", line: (colour, size, qty) => `${colour}، مقاس ${size}، الكمية ${qty}`,
    gone: "لم يعد متاحًا",
    goneError: (names) => `${names.join("، ")} لم ${names.length === 1 ? "يعد" : "تعد"} متاحة. احذفها من الحقيبة علشان تكمل الطلب.`,
    fields: {
      name: "اكتب اسمك بالكامل.", phone: "اكتب رقم موبايل مصري، مثلًا 010 1234 5678.",
      governorate: "اختر محافظتك.", email: "اكتب بريدًا إلكترونيًا صحيحًا.", city: "اكتب مدينتك.",
      address: "اكتب الشارع ورقم العمارة والدور."
    },
    emptyTitle: "حقيبتك فاضية", emptyBody: "أضف حذاء لحقيبتك علشان تكمل الطلب.",
    failed: "مقدرناش نسجّل طلبك. جرّب تاني بعد شوية.",
    placed: "تم الطلب.", thanks: (name) => `شكرًا يا ${name}.`, number: "رقم طلبك",
    callYou: (phone, total) => `هنتصل أو نبعت رسالة على ${phone} للتأكيد قبل الشحن. ادفع للمندوب ${total} نقدًا عند الاستلام.`,
    whatsapp: "ابعت الطلب على واتساب", track: "تابع الطلب", keepShopping: "كمّل تسوّق",
    waOrder: (id) => `طلب ${id} (الدفع عند الاستلام)`, waTotal: (t) => `الإجمالي: ${t}`,
    chooseGovFirst: "اختر محافظتك", placeOrder: "أكّد الطلب", continuePay: "كمّل للدفع",
    promoLabel: "كود الخصم", promoApply: "تطبيق", promoChecking: "جاري التحقق…", promoRemove: "إزالة الكود",
    promoEmpty: "اكتب كود الخصم.", promoOff: "مش قادرين نتحقق من أكواد الخصم دلوقتي. جرّب تاني بعد شوية.",
    promoApplied: (code) => `تم تطبيق ${code}.`,
    promoMin: (code, amount) => `أضف ${amount} كمان لحقيبتك علشان تستخدم ${code}.`,
    creditLabel: "كارت هدية أو رصيد المتجر", creditApply: "استخدم", creditEmpty: "اكتب الكود، مثلًا OG-AB12-CD34.",
    creditOff: "مش قادرين نتحقق من الأكواد دلوقتي. جرّب تاني بعد شوية.",
    creditApplied: (code, used, left) => `${code}: اتخصم ${used}${left ? `، ويتبقى ${left} على الكود بعد الطلب ده` : ""}.`,
    creditYours: "رصيدك في المتجر", creditUseThis: "استخدم",
    creditCovers: "رصيدك يغطي الطلب كله، مفيش حاجة تدفعها.",
    submitCredit: "أكّد الطلب، مدفوع برصيد المتجر",
    callYouPaid: (phone) => `هنتصل أو نبعت رسالة على ${phone} للتأكيد قبل الشحن. الطلب مدفوع برصيد المتجر، مفيش حاجة تدفعها للمندوب.`,
    agree: { start: "بتأكيد طلبك أنت موافق على ", terms: "الشروط والأحكام", and: " و", returns: "سياسة الإرجاع", end: "." }
  },
  complete: {
    unconfirmedTitle: "مقدرناش نتأكد من عملية الدفع",
    unconfirmedBody: "لو اتخصم منك فلوس، متدفعش تاني. تواصل معانا وهنراجعها لك:",
    back: "ارجع لإتمام الطلب", paid: "تم الدفع. شكرًا.", thanks: (n) => `شكرًا يا ${n}.`,
    number: "رقم طلبك", received: (amount) => `استلمنا ${amount} وهنتصل بيك أو نبعتلك رسالة قبل ما المندوب يوصل.`,
    keepShopping: "كمّل تسوّق", processingTitle: "عملية الدفع قيد المراجعة",
    processing: "بعض طرق الدفع بتاخد دقايق للتأكيد. هنتواصل معاك أول ما تتم. مش محتاج تدفع تاني.",
    backShop: "ارجع للمتجر", failedTitle: "عملية الدفع لم تتم",
    failed: "مفيش أي مبلغ اتخصم، وحقيبتك لسه محفوظة. جرّب بطاقة أو محفظة تانية، أو اختار الدفع عند الاستلام.",
    track: "تابع الطلب"
  },
  login: {
    title: "تسجيل الدخول", checkoutTitle: "سجّل الدخول لإتمام الطلب",
    lede: "سجّل الدخول بجوجل علشان تطلب، وتتابع طلباتك، وتحفظ الأحذية اللي عاجباك على أي جهاز.",
    checkoutLede: "محتاج حساب علشان تطلب. سجّل الدخول بجوجل وهترجع لحقيبتك على طول. بياخد ثواني.",
    error: "مقدرناش نسجّل دخولك. جرّب تاني.",
    fine: "بنستخدم اسمك وبريدك من جوجل بس. عمرنا ما بننشر أي حاجة.",
    google: "المتابعة باستخدام جوجل", opening: "جاري فتح جوجل…",
    unavailable: "تسجيل الدخول بجوجل غير متاح دلوقتي. جرّب تاني بعد شوية."
  },
  account: {
    hi: (name) => (name ? `أهلًا يا ${name}` : "أهلًا"), signedInAs: (e) => `مسجّل الدخول باسم ${e}`,
    openAdmin: "افتح لوحة الإدارة", signOut: "تسجيل الخروج", orders: "طلباتك",
    noOrders: "مفيش طلبات لسه. طلباتك هتظهر هنا.", startShopping: "ابدأ التسوّق",
    pairs: (n) => (n === 1 ? "زوج واحد" : n === 2 ? "زوجان" : `${n} أزواج`),
    credit: "رصيدك في المتجر", creditHow: "استخدم الكود في صفحة الدفع تحت \"كارت هدية أو رصيد المتجر\". اللي مش هتصرفه بيفضل على الكود.",
    creditLeft: (left, of) => `متبقي ${left} من ${of}`, creditUntil: (d) => `صالح لحد ${d}`,
    creditKind: (gift) => (gift ? "كارت هدية" : "رصيد مسترد"),
    saved: "الأحذية المحفوظة", savedEmpty: "اضغط على القلب في أي حذاء علشان تحفظه هنا.",
    details: "بياناتك", detailsNote: "بنستخدمها علشان نملأ بيانات الطلب بدالك.",
    name: "الاسم", phone: "رقم الموبايل", size: "مقاس حذائك (أوروبي)", notSet: "غير محدد",
    save: "احفظ البيانات", saving: "جاري الحفظ…", savedOk: "تم حفظ بياناتك.",
    errSession: "انتهت جلستك. سجّل الدخول تاني علشان تحفظ.", errName: "اكتب اسمك.",
    errPhone: "اكتب رقم موبايل مصري، مثلًا 010 1234 5678.", errSize: "اختر مقاسك من القائمة.",
    errSave: "مقدرناش نحفظ بياناتك. جرّب تاني."
  },
  orderPage: {
    title: (n) => `طلب ${n}`, placedOn: (d) => `تم الطلب في ${d}`, progress: "مراحل الطلب", placed: "تم الطلب",
    courier: "شركة الشحن", tracking: "رقم التتبع", items: "المنتجات", delivery: "التوصيل", payment: "الدفع",
    card: "بطاقة أو محفظة (Kashier)", cod: "الدفع عند الاستلام", qty: (n) => `الكمية ${n}`,
    questions: "عندك سؤال عن الطلب ده؟ راسلنا واكتب رقم الطلب."
  },
  status: {
    pending_payment: "في انتظار الدفع", pending: "جديد", confirmed: "تم التأكيد", packed: "تم التغليف", shipped: "تم الشحن",
    delivered: "تم التوصيل", cancelled: "ملغي", returned: "مرتجع", refunded: "تم رد المبلغ"
  },
  statusHelp: {
    pending_payment: "مستنيين عملية الدفع بالبطاقة تتم.",
    pending: "وصلنا طلبك وهنتصل بيك أو نبعتلك رسالة للتأكيد.",
    confirmed: "طلبك اتأكد وبنجهزه.",
    packed: "حذاؤك متغلّف ومستني المندوب.",
    shipped: "طلبك في الطريق.", delivered: "تم التوصيل. استمتع بحذائك الجديد.",
    cancelled: "الطلب ده اتلغى.", returned: "الطلب ده رجع لنا.", refunded: "تم رد مبلغ الطلب ده."
  },
  notFound: { title: "ضيّعت فردة؟", body: "مش لاقيين الصفحة دي. ممكن تكون اتنقلت أو الرابط غلط.", browse: "تصفّح كل الأحذية" },
  reviews: {
    title: "التقييمات",
    stars: (n) => `${n} من 5 نجوم`,
    summary: (avg, n) => `${avg} من 5، من ${n} ${n === 1 ? "تقييم" : "تقييمات"}`,
    count: (n) => `${n} ${n === 1 ? "تقييم" : "تقييمات"}`,
    none: "مفيش تقييمات لسه. أي حد يستلم الحذاء ده يقدر يقيّمه.",
    verified: "اشترى الحذاء ده",
    anon: "عميل OG",
    reply: "رد OG",
    fit: { runs_small: "مقاسه صغير", true_to_size: "مقاسه مظبوط", runs_large: "مقاسه كبير" },
    fitTitle: "المقاس كان عامل إزاي؟",
    fitMost: (fit, n, total) => `${n} من ${total} قالوا: ${fit}`,
    fitAdvice: {
      runs_small: "أغلب المشترين بيقولوا إن المقاس صغير شوية. خد مقاس أكبر بواحد.",
      true_to_size: "أغلب المشترين بيقولوا إن المقاس مظبوط. خد مقاسك المعتاد.",
      runs_large: "أغلب المشترين بيقولوا إن المقاس كبير شوية. خد مقاس أصغر بواحد."
    },
    fitBasis: (n) => `بناءً على ${n} تقييمات.`,
    write: "قيّم الحذاء ده",
    edit: "عدّل تقييمك",
    rating: "تقييمك",
    rate: (n) => `${n} ${n === 1 ? "نجمة" : "نجوم"}`,
    comment: "رأيك (اختياري)",
    commentHint: "إيه اللي عجبك؟ مريح ولا لأ؟ لحد 1000 حرف.",
    send: "ابعت التقييم",
    sending: "بيتبعت…",
    sent: "شكرًا. تقييمك هيظهر هنا بعد ما نراجعه، غالبًا خلال يوم.",
    pending: "تقييمك مستني المراجعة. هيظهر هنا أول ما يتوافق عليه.",
    approved: "تقييمك منشور. شكرًا ليك.",
    hidden: "تقييمك متنشرش. تقدر تعدّله وتبعته تاني.",
    signIn: "سجّل دخول علشان تقيّم الحذاء ده",
    notYet: "تقدر تقيّم الحذاء ده أول ما طلبك يوصلك.",
    pickRating: "اختار من نجمة لـ 5 نجوم.",
    failed: "التقييم متبعتش. جرّب تاني.",
    fromOrder: "قيّم"
  },
  updates: {
    button: "ابعتلي تحديثات الطلب على الموبايل ده",
    why: "هنبلّغك لما طلبك يتأكد ويتشحن ويوصل. من غير رسائل ولا إيميلات.",
    on: "تحديثات الطلب شغالة على الموبايل ده.",
    ios: "على الآيفون: اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية. افتح الموقع من الشاشة الرئيسية علشان تشغّل التحديثات.",
    blocked: "الإشعارات مقفولة للموقع ده. اسمح بيها من إعدادات المتصفح علشان توصلك التحديثات.",
    unsupported: "المتصفح ده مش بيدعم الإشعارات. تقدر تتابع طلبك من هنا في أي وقت.",
    failed: "حصلت مشكلة. جرّب تاني."
  },
  errors: {
    CARD_REQUIRED: "مش هنقدر نقبل الدفع عند الاستلام للطلب ده. اختار الدفع بالكارت، أو كلّمنا على واتساب.",
    SIGN_IN_REQUIRED: "سجّل الدخول علشان تأكد طلبك.",
    EMPTY_BAG: "حقيبتك فاضية.",
    TOO_MANY_LINES: "دي أنواع كتير في طلب واحد. قسّمها على طلبين.",
    INVALID_PHONE: "اكتب رقم موبايل مصري، مثلًا 010 1234 5678.",
    MISSING_DETAILS: "اكتب اسمك والمحافظة والمدينة والعنوان.",
    RATE_LIMITED: "عملت كذا طلب في آخر ساعة. كلّمنا أو ابعتلنا رسالة وهنساعدك تكمّل الطلب ده.",
    INVALID_QTY: "راجع الكميات في حقيبتك وجرّب تاني.",
    UNAVAILABLE: "في حذاء في حقيبتك لم يعد متاحًا. احذفه وجرّب تاني.",
    INVALID_PROMO: "كود الخصم ده غير صالح.",
    CREDIT_INVALID: "كود الهدية أو الرصيد ده غير صالح.", CREDIT_EXPIRED: "الكود ده انتهت صلاحيته.",
    CREDIT_EMPTY: "مفيش رصيد متبقي على الكود ده.",
    PROMO_USED_UP: "كود الخصم ده استُخدم بالكامل.",
    PROMO_MIN_SPEND: "حقيبتك لم تصل للحد الأدنى لكود الخصم ده.",
    PROMO_ALREADY_USED: "أنت استخدمت كود الخصم ده قبل كده.",
    INVALID_METHOD: "اختار طريقة الدفع.",
    offline: "الطلب متوقف لحظات. جرّب تاني بعد شوية.",
    unreadable: "مقدرناش نقرأ طلبك. حدّث الصفحة وجرّب تاني.",
    cardOff: "الدفع بالبطاقة مش متاح دلوقتي. اختار الدفع عند الاستلام، أو جرّب بعدين.",
    emailCard: "اكتب بريدك الإلكتروني علشان نبعتلك إيصال الدفع.",
    emailBad: "اكتب بريدًا إلكترونيًا صحيحًا، أو سيبه فاضي.",
    cardStart: "مقدرناش نفتح صفحة الدفع. مفيش أي مبلغ اتخصم. جرّب تاني، أو اختار الدفع عند الاستلام.",
    soldOut: (name, size) => `${name} مقاس ${size} نفد أو الكمية المتاحة أقل من المطلوب. غيّر المقاس أو الكمية وجرّب تاني.`,
    soldOutAny: "واحد من المقاسات نفد حالًا. راجع حقيبتك وجرّب تاني.",
    badItem: "في منتج في حقيبتك مقدرناش نقرأه.",
    colourAgain: (n) => `اختار لون ${n} تاني.`,
    sizeAgain: (n) => `اختار مقاس ${n} تاني.`,
    qtyRange: (n, max) => `كمية ${n} لازم تكون بين 1 و${max}.`
  },
  governorates: {
    Cairo: "القاهرة", Giza: "الجيزة", Alexandria: "الإسكندرية", Qalyubia: "القليوبية", Dakahlia: "الدقهلية",
    Sharqia: "الشرقية", Gharbia: "الغربية", Monufia: "المنوفية", Beheira: "البحيرة", "Kafr El Sheikh": "كفر الشيخ",
    Damietta: "دمياط", "Port Said": "بورسعيد", Ismailia: "الإسماعيلية", Suez: "السويس", Faiyum: "الفيوم",
    "Beni Suef": "بني سويف", Minya: "المنيا", Asyut: "أسيوط", Sohag: "سوهاج", Qena: "قنا", Luxor: "الأقصر",
    Aswan: "أسوان", "Red Sea": "البحر الأحمر", "New Valley": "الوادي الجديد", Matrouh: "مطروح",
    "North Sinai": "شمال سيناء", "South Sinai": "جنوب سيناء"
  }
};

const DICTS: Record<Locale, Dict> = { en, ar };

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "ar";

/** Text and formatters for one language. */
export function i18n(locale: Locale) {
  const intl = locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG";
  const money = new Intl.NumberFormat(intl, { style: "currency", currency: "EGP", maximumFractionDigits: 0 });
  const dt = new Intl.DateTimeFormat(locale === "ar" ? intl : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
  const d = new Intl.DateTimeFormat(locale === "ar" ? intl : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });
  const t = DICTS[locale];
  return {
    locale,
    dir: (locale === "ar" ? "rtl" : "ltr") as "rtl" | "ltr",
    /** List separator: "، " in Arabic, ", " in English */
    sep: locale === "ar" ? "، " : ", ",
    t,
    money: (n: number) => money.format(n),
    dateTime: (iso: string) => dt.format(new Date(iso)),
    date: (iso: string) => d.format(new Date(iso)),
    status: (s: string) => t.status[s] ?? s,
    cat: (c: string) => t.cat[c] ?? c,
    gov: (g: string) => t.governorates[g] ?? g
  };
}

export type I18n = ReturnType<typeof i18n>;

/** Picks a language from the browser's Accept-Language header. */
export function localeFromHeader(header: string | null): Locale {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("ar") ? "ar" : "en";
}
