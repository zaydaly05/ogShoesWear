import type { Locale } from "./i18n";

/*
 * Store policies, in English and Arabic. Plain text only: {email} becomes a
 * mail link, {free} the free-delivery threshold, and [[/path|label]] a link.
 * Review these with your own details before relying on them.
 */
export type PolicyKey = "returns" | "privacy" | "terms";

export interface Policy {
  title: string;
  description: string;
  lede: string;
  sections: { h: string; p: string[] }[];
}

export const POLICY_UPDATED = "2026-12-03";

const en: Record<PolicyKey, Policy> = {
  returns: {
    title: "Returns and refunds",
    description: "Return or exchange shoes within 14 days of delivery. How to start a return, and when your money comes back.",
    lede: "If a pair isn't right, send it back within 14 days of delivery. Exchanges and returns of unworn shoes are free.",
    sections: [
      { h: "What you can return", p: [
        "Shoes that are unworn, clean and in their original box with all tags, within 14 days of the day they were delivered.",
        "Try shoes on indoors on a clean surface. Shoes worn outside, or with marks or creases from wear, can't be accepted unless they are faulty.",
        "Sale shoes can be returned on the same terms as full-price shoes."
      ] },
      { h: "Faulty or wrong items", p: [
        "If a pair arrives damaged, faulty or isn't what you ordered, tell us within 14 days of delivery and send a photo to {email}. We'll replace it or refund you in full, including the delivery fee you paid, and we cover the cost of collecting it."
      ] },
      { h: "How to start a return or exchange", p: [
        "Email {email}, or message us, with your order number (for example OG-261203-6F3C3), which pair you're returning, and whether you'd like a different size or a refund. You can find your order number in [[/account|your account]].",
        "We'll arrange for a courier to collect the shoes from your address at no cost. Pack them in their original shoe box, inside a bag or outer box so the shoe box isn't damaged."
      ] },
      { h: "Exchanges", p: [
        "If your new size is in stock, we send it as soon as we receive the returned pair. If it's sold out, we refund you instead."
      ] },
      { h: "Refunds", p: [
        "We check returned shoes within 2 working days of receiving them, then send your refund.",
        "Card and wallet payments are refunded to the same card or wallet through Kashier. Your bank usually shows the money within 7 to 14 working days.",
        "Cash on delivery orders are refunded by bank transfer, InstaPay or mobile wallet, whichever you prefer, within 5 working days of our check.",
        "We refund the price of the shoes you return. The original delivery fee is refunded only if the pair was faulty or wrong."
      ] },
      { h: "Cancelling an order", p: [
        "You can cancel any order before it ships by emailing or messaging us with your order number. If you paid by card, we refund the full amount.",
        "Once an order has shipped, you can refuse it at the door or return it under this policy."
      ] }
    ]
  },
  privacy: {
    title: "Privacy policy",
    description: "What personal information OG Shoeswear collects, why we need it, who we share it with, and your rights.",
    lede: "We collect only what we need to deliver your shoes and run your account. We never sell your information.",
    sections: [
      { h: "Who we are", p: [
        "Osama Ghanem Shoeswear (\"OG Shoeswear\", \"we\") runs this website and is responsible for your personal information. Contact us at {email}."
      ] },
      { h: "What we collect", p: [
        "Account: your name, email address and profile picture from Google when you sign in with Google. We never see your Google password.",
        "Orders: your name, mobile number, delivery address, the shoes you order and how you paid. If you choose to save your details, we keep your address for next time.",
        "Saved shoes: the pairs you save with the heart button.",
        "Payments: card and wallet payments are handled by Kashier on their secure page. We receive only a confirmation that the payment went through, never your card number.",
        "Technical: our hosting provider keeps short-lived server logs, such as your IP address and browser type, to keep the site secure and working."
      ] },
      { h: "Why we use it", p: [
        "To take and deliver your order, call or message you about it, handle returns and refunds, keep your account working, prevent fraud and abuse, and meet our legal and accounting duties.",
        "We don't send marketing messages unless you ask for them, and you can stop them at any time."
      ] },
      { h: "Who we share it with", p: [
        "Only the companies that help us run the store, and only what each needs: the courier (your name, phone and address, to deliver your order), Kashier (to take card and wallet payments), Google (to sign you in), Supabase (our database) and Vercel (our website hosting).",
        "We may also share information when the law requires it. We never sell or rent your personal information."
      ] },
      { h: "Cookies and storage on your device", p: [
        "We use only cookies the site needs: one keeps you signed in, one remembers your language, and one remembers light or dark mode. Your bag and saved shoes are also kept in your browser so they're still there when you come back.",
        "We don't use advertising or tracking cookies."
      ] },
      { h: "How long we keep it", p: [
        "We keep order records for as long as tax and accounting law requires. We keep your account until you ask us to delete it. Server logs are deleted automatically after a short period."
      ] },
      { h: "Your rights", p: [
        "You can see and update your details in [[/account|your account]]. You can also ask us for a copy of your information, ask us to correct it, or ask us to delete your account, by emailing {email}. We'll reply within 30 days. Some order records must be kept by law even after an account is deleted.",
        "We handle personal information in line with Egypt's Personal Data Protection Law (Law No. 151 of 2020)."
      ] },
      { h: "Keeping it safe", p: [
        "The site uses encrypted connections (HTTPS), payments happen on Kashier's secure page, and access to order information is limited to the people who need it to run the store."
      ] },
      { h: "Changes", p: [
        "If we change this policy, we'll update the date on this page. If a change is significant, we'll tell you when you next sign in."
      ] }
    ]
  },
  terms: {
    title: "Terms and conditions",
    description: "The terms for buying shoes from OG Shoeswear: accounts, prices, payment, delivery, promo codes and returns.",
    lede: "These terms apply when you use this website or buy from OG Shoeswear. By placing an order, you agree to them.",
    sections: [
      { h: "About us", p: [
        "This website is run by Osama Ghanem Shoeswear (\"OG Shoeswear\", \"we\"), an online shoe store delivering across Egypt. Contact us at {email}."
      ] },
      { h: "Your account", p: [
        "You need to sign in with Google to place an order. Keep your Google account secure; orders placed from your account are treated as yours. Please give a real name, mobile number and address so we can deliver."
      ] },
      { h: "Prices", p: [
        "Prices are in Egyptian pounds (EGP). The delivery fee depends on your governorate and is shown at checkout before you place your order. Delivery is free on orders over {free}.",
        "We check prices carefully, but if a shoe was clearly listed at the wrong price, we'll contact you before shipping and you can choose to pay the correct price or cancel for a full refund."
      ] },
      { h: "Orders", p: [
        "When you place an order, we confirm it on screen and may call or message you to check the details. A pair is reserved for you when you order. We may cancel an order, with a full refund of anything you paid, if a size turns out to be unavailable, we can't reach you to confirm a cash order, or we suspect fraud."
      ] },
      { h: "Payment", p: [
        "You can pay cash to the courier when your order arrives, or pay by card or mobile wallet through Kashier. Card orders are prepared once the payment is confirmed. An unpaid card order is released after a short time and the shoes go back on sale."
      ] },
      { h: "Delivery", p: [
        "We deliver to all 27 governorates. Orders usually ship within 24 hours on working days and arrive in 2 to 4 working days; remote areas can take longer. Delivery times are estimates, not guarantees. Please check your shoes when they arrive."
      ] },
      { h: "Promo codes", p: [
        "One promo code can be used per order. Codes may have an end date, a minimum spend, a limit on total uses, or a limit of one use per customer, as shown when you apply them. Codes have no cash value and can't be combined. If you return part of an order, the refund is the amount you actually paid for those shoes after the discount."
      ] },
      { h: "Returns", p: [
        "You can return or exchange unworn shoes within 14 days of delivery. See our [[/returns|returns and refunds policy]] for how it works. Nothing in these terms affects your rights under Egypt's Consumer Protection Law (Law No. 181 of 2018)."
      ] },
      { h: "Using the site", p: [
        "Please don't misuse the site, for example by placing fake orders, trying to get around prices or stock limits, or interfering with how it works. The site's design, photos, logo and text belong to OG Shoeswear."
      ] },
      { h: "Our responsibility", p: [
        "We're responsible for delivering shoes as described and for the rights you have by law. We're not responsible for delays or losses caused by events outside our reasonable control, such as courier disruption or severe weather."
      ] },
      { h: "Law and disputes", p: [
        "These terms are governed by the laws of the Arab Republic of Egypt. If something goes wrong, contact us first at {email} and we'll do our best to put it right."
      ] },
      { h: "Changes", p: [
        "We may update these terms. The version on this page when you place an order is the one that applies to that order."
      ] }
    ]
  }
};

const ar: Record<PolicyKey, Policy> = {
  returns: {
    title: "الإرجاع والاسترداد",
    description: "أرجع أو استبدل الحذاء خلال 14 يومًا من الاستلام. إزاي تبدأ الإرجاع، وإمتى فلوسك ترجع.",
    lede: "لو الحذاء مش مناسب، ابعته لنا خلال 14 يومًا من الاستلام. الاستبدال وإرجاع الأحذية غير المستعملة مجانًا.",
    sections: [
      { h: "إيه اللي ينفع يرجع", p: [
        "الأحذية غير المستعملة والنظيفة في علبتها الأصلية بكل التيكيتات، خلال 14 يومًا من يوم الاستلام.",
        "جرّب الحذاء جوه البيت على أرضية نضيفة. الأحذية اللي اتلبست برّه أو عليها علامات أو تكسير من الاستخدام مش هنقدر نقبلها إلا لو فيها عيب.",
        "أحذية التخفيضات ترجع بنفس شروط الأحذية بالسعر الكامل."
      ] },
      { h: "منتج فيه عيب أو غلط", p: [
        "لو الحذاء وصل تالف أو فيه عيب أو مش اللي طلبته، بلّغنا خلال 14 يومًا من الاستلام وابعت صورة على {email}. هنستبدله أو نرجّع لك المبلغ كامل بما فيه رسوم التوصيل، وإحنا بنتحمّل تكلفة استلامه منك."
      ] },
      { h: "إزاي تبدأ الإرجاع أو الاستبدال", p: [
        "ابعت على {email} أو راسلنا برقم الطلب (مثلًا OG-261203-6F3C3)، والحذاء اللي هترجّعه، وهل عايز مقاس تاني ولا استرداد المبلغ. هتلاقي رقم طلبك في [[/account|حسابك]].",
        "هنبعت مندوب يستلم الحذاء من عنوانك مجانًا. حط الحذاء في علبته الأصلية، وجوه كيس أو كرتونة علشان العلبة ما تتبهدلش."
      ] },
      { h: "الاستبدال", p: [
        "لو المقاس الجديد متاح، هنبعته أول ما نستلم الحذاء المرتجع. لو نفد، هنرجّع لك المبلغ بدلًا منه."
      ] },
      { h: "استرداد المبلغ", p: [
        "بنفحص الأحذية المرتجعة خلال يومين عمل من استلامها، وبعدها بنرجّع المبلغ.",
        "المدفوعات بالبطاقة أو المحفظة بترجع على نفس البطاقة أو المحفظة عن طريق Kashier. البنك عادةً بيظهر المبلغ خلال 7 إلى 14 يوم عمل.",
        "طلبات الدفع عند الاستلام بنرجّع مبلغها بتحويل بنكي أو InstaPay أو محفظة موبايل، حسب اختيارك، خلال 5 أيام عمل من الفحص.",
        "بنرجّع سعر الأحذية المرتجعة. رسوم التوصيل الأصلية بترجع بس لو الحذاء كان فيه عيب أو غلط."
      ] },
      { h: "إلغاء الطلب", p: [
        "تقدر تلغي أي طلب قبل الشحن لما تبعتلنا برقم الطلب. لو دفعت بالبطاقة، هنرجّع المبلغ كامل.",
        "بعد شحن الطلب، تقدر ترفض استلامه أو ترجّعه حسب السياسة دي."
      ] }
    ]
  },
  privacy: {
    title: "سياسة الخصوصية",
    description: "البيانات الشخصية اللي OG Shoeswear بتجمعها، وليه محتاجينها، ومين بنشاركها معاه، وحقوقك.",
    lede: "بنجمع بس اللي محتاجينه علشان نوصّل طلبك ونشغّل حسابك. وعمرنا ما بنبيع بياناتك.",
    sections: [
      { h: "إحنا مين", p: [
        "الموقع ده تابع لمتجر Osama Ghanem Shoeswear، واسمه المختصر OG Shoeswear، وإحنا المسؤولين عن بياناتك الشخصية. تواصل معانا على {email}."
      ] },
      { h: "بنجمع إيه", p: [
        "الحساب: اسمك وبريدك الإلكتروني وصورتك من جوجل لما تسجّل الدخول بجوجل. إحنا عمرنا ما بنشوف كلمة سر جوجل.",
        "الطلبات: اسمك ورقم موبايلك وعنوان التوصيل والأحذية اللي طلبتها وطريقة الدفع. لو اخترت تحفظ بياناتك، بنحتفظ بعنوانك للمرة الجاية.",
        "الأحذية المحفوظة: الأحذية اللي بتحفظها بزرار القلب.",
        "الدفع: الدفع بالبطاقة والمحفظة بيتم على صفحة Kashier الآمنة. إحنا بنستلم بس تأكيد إن الدفع تم، وعمرنا ما بنشوف رقم بطاقتك.",
        "بيانات تقنية: شركة الاستضافة بتحتفظ بسجلات قصيرة المدة، زي عنوان IP ونوع المتصفح، علشان الموقع يفضل آمن وشغّال."
      ] },
      { h: "بنستخدمها ليه", p: [
        "علشان ناخد طلبك ونوصّله، ونتصل بيك أو نراسلك بخصوصه، ونخلّص الإرجاع والاسترداد، ونشغّل حسابك، ونمنع الاحتيال وسوء الاستخدام، ونلتزم بواجباتنا القانونية والمحاسبية.",
        "مش بنبعت رسائل تسويقية إلا لو طلبتها، وتقدر توقفها في أي وقت."
      ] },
      { h: "بنشاركها مع مين", p: [
        "بس الشركات اللي بتساعدنا نشغّل المتجر، وكل واحدة باللي محتاجاه بس: شركة الشحن (اسمك وتليفونك وعنوانك علشان توصّل الطلب)، وKashier (للدفع بالبطاقة والمحفظة)، وجوجل (لتسجيل الدخول)، وSupabase (قاعدة البيانات)، وVercel (استضافة الموقع).",
        "ممكن كمان نشارك بيانات لو القانون طلب ده. عمرنا ما بنبيع أو نأجّر بياناتك الشخصية."
      ] },
      { h: "الكوكيز والتخزين على جهازك", p: [
        "بنستخدم بس الكوكيز اللي الموقع محتاجها: واحدة بتخليك مسجّل دخول، وواحدة بتفتكر لغتك، وواحدة بتفتكر الوضع الفاتح أو الداكن. حقيبتك والأحذية المحفوظة كمان بتتحفظ في متصفحك علشان تلاقيها لما ترجع.",
        "مش بنستخدم كوكيز إعلانات أو تتبّع."
      ] },
      { h: "بنحتفظ بيها قد إيه", p: [
        "بنحتفظ بسجلات الطلبات طول المدة اللي قانون الضرائب والمحاسبة بيطلبها. وبنحتفظ بحسابك لحد ما تطلب حذفه. سجلات الخادم بتتمسح تلقائيًا بعد فترة قصيرة."
      ] },
      { h: "حقوقك", p: [
        "تقدر تشوف بياناتك وتعدّلها من [[/account|حسابك]]. وتقدر كمان تطلب نسخة من بياناتك، أو تصحيحها، أو حذف حسابك، لما تبعت على {email}. هنرد خلال 30 يومًا. بعض سجلات الطلبات لازم نحتفظ بيها قانونًا حتى بعد حذف الحساب.",
        "بنتعامل مع البيانات الشخصية طبقًا لقانون حماية البيانات الشخصية المصري (القانون رقم 151 لسنة 2020)."
      ] },
      { h: "حماية بياناتك", p: [
        "الموقع بيستخدم اتصالات مشفّرة (HTTPS)، والدفع بيتم على صفحة Kashier الآمنة، والوصول لبيانات الطلبات مقصور على الناس اللي محتاجينها لتشغيل المتجر."
      ] },
      { h: "التعديلات", p: [
        "لو عدّلنا السياسة دي، هنحدّث التاريخ في الصفحة دي. ولو التعديل مهم، هنبلّغك أول ما تسجّل الدخول."
      ] }
    ]
  },
  terms: {
    title: "الشروط والأحكام",
    description: "شروط الشراء من OG Shoeswear: الحساب، والأسعار، والدفع، والتوصيل، وأكواد الخصم، والإرجاع.",
    lede: "الشروط دي بتنطبق لما تستخدم الموقع أو تشتري من OG Shoeswear. بتأكيد طلبك أنت موافق عليها.",
    sections: [
      { h: "عنّا", p: [
        "الموقع ده تابع لمتجر Osama Ghanem Shoeswear، واسمه المختصر OG Shoeswear، وهو متجر أحذية أونلاين بيوصّل لكل مصر. تواصل معانا على {email}."
      ] },
      { h: "حسابك", p: [
        "محتاج تسجّل الدخول بجوجل علشان تطلب. خلّي حساب جوجل بتاعك آمن؛ الطلبات اللي بتتعمل من حسابك بتتحسب عليك. من فضلك اكتب اسمك الحقيقي ورقم موبايلك وعنوانك علشان نقدر نوصّل."
      ] },
      { h: "الأسعار", p: [
        "الأسعار بالجنيه المصري. رسوم التوصيل حسب محافظتك وبتظهر عند إتمام الطلب قبل ما تأكده. التوصيل مجاني للطلبات فوق {free}.",
        "بنراجع الأسعار كويس، لكن لو حذاء اتعرض بسعر غلط بشكل واضح، هنتواصل معاك قبل الشحن وتختار تدفع السعر الصحيح أو تلغي وتسترد المبلغ كامل."
      ] },
      { h: "الطلبات", p: [
        "لما تأكد طلبك بنعرض لك التأكيد على الشاشة، وممكن نتصل بيك أو نراسلك نراجع البيانات. الحذاء بيتحجز لك أول ما تطلب. ممكن نلغي الطلب، ونرجّع أي مبلغ دفعته كامل، لو المقاس طلع مش متاح، أو مقدرناش نوصلك لتأكيد طلب الدفع عند الاستلام، أو شكّينا في احتيال."
      ] },
      { h: "الدفع", p: [
        "تقدر تدفع نقدًا للمندوب لما الطلب يوصل، أو تدفع بالبطاقة أو محفظة الموبايل عن طريق Kashier. طلبات البطاقة بتتجهّز بعد تأكيد الدفع. وطلب البطاقة اللي ما اتدفعش بيتلغي بعد وقت قصير والأحذية بترجع للبيع."
      ] },
      { h: "التوصيل", p: [
        "بنوصّل لكل المحافظات الـ27. الطلبات عادةً بتتشحن خلال 24 ساعة في أيام العمل وبتوصل خلال 2 إلى 4 أيام عمل، والمناطق البعيدة ممكن تاخد وقت أطول. مواعيد التوصيل تقديرية مش مضمونة. من فضلك افحص الحذاء لما يوصل."
      ] },
      { h: "أكواد الخصم", p: [
        "ينفع تستخدم كود خصم واحد بس في كل طلب. الأكواد ممكن يكون ليها تاريخ انتهاء، أو حد أدنى للشراء، أو عدد استخدامات محدود، أو استخدام مرة واحدة لكل عميل، وده بيظهر لما تطبّقه. الأكواد ملهاش قيمة نقدية ومينفعش تتجمع. لو رجّعت جزء من الطلب، المبلغ المسترد هو اللي دفعته فعلًا للأحذية دي بعد الخصم."
      ] },
      { h: "الإرجاع", p: [
        "تقدر ترجّع أو تستبدل الأحذية غير المستعملة خلال 14 يومًا من الاستلام. شوف [[/returns|سياسة الإرجاع والاسترداد]] علشان تعرف التفاصيل. مفيش حاجة في الشروط دي بتأثر على حقوقك طبقًا لقانون حماية المستهلك المصري (القانون رقم 181 لسنة 2018)."
      ] },
      { h: "استخدام الموقع", p: [
        "من فضلك ما تسيئش استخدام الموقع، زي إنك تعمل طلبات وهمية، أو تحاول تتحايل على الأسعار أو حدود المخزون، أو تعطّل شغل الموقع. تصميم الموقع وصوره واللوجو والنصوص ملك OG Shoeswear."
      ] },
      { h: "مسؤوليتنا", p: [
        "إحنا مسؤولين إن الأحذية توصل زي ما هي موصوفة، وعن حقوقك اللي القانون بيديهالك. ومش مسؤولين عن التأخير أو الخسائر اللي سببها ظروف خارج سيطرتنا المعقولة، زي تعطّل شركات الشحن أو سوء الأحوال الجوية."
      ] },
      { h: "القانون والنزاعات", p: [
        "الشروط دي خاضعة لقوانين جمهورية مصر العربية. لو حصلت مشكلة، تواصل معانا الأول على {email} وهنعمل كل اللي نقدر عليه علشان نحلّها."
      ] },
      { h: "التعديلات", p: [
        "ممكن نعدّل الشروط دي. النسخة الموجودة في الصفحة دي وقت ما بتأكد طلبك هي اللي بتنطبق على الطلب ده."
      ] }
    ]
  }
};

export const getPolicy = (key: PolicyKey, locale: Locale) => (locale === "ar" ? ar : en)[key];
