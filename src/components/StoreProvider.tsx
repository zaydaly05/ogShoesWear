"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useCatalog } from "./CatalogProvider";
import { useAuth } from "./AuthProvider";
import { useI18n } from "./I18nProvider";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { STORE } from "@/lib/config";
import { cartTotals, lineKey, type CartLine } from "@/lib/cart";

type Panel = "cart" | "wish" | "search" | null;

interface StoreState {
  cart: CartLine[];
  wish: string[];
  ready: boolean;
  totals: { subtotal: number; shipping: number; total: number };
  count: number;
  panel: Panel;
  toast: string;
  bump: number;
  addToCart: (l: CartLine) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  toggleWish: (id: string) => void;
  openPanel: (p: Panel) => void;
  showToast: (msg: string) => void;
}

const Ctx = createContext<StoreState | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem("og:" + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem("og:" + key, JSON.stringify(value)); } catch { /* storage blocked */ }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wish, setWish] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [toast, setToast] = useState("");
  const [bump, setBump] = useState(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { get: getProduct, all } = useCatalog();
  const { user } = useAuth();
  const bag = useI18n().t.bag;
  const synced = useRef("");

  useEffect(() => {
    setCart(load<CartLine[]>("cart", []).filter(l => getProduct(l.id)));
    setWish(load<string[]>("wish", []).filter(id => getProduct(id)));
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (ready) save("cart", cart); }, [cart, ready]);

  // Signed in: saved shoes live in the account too. Shoes saved while signed out are merged in.
  useEffect(() => {
    if (!ready || !user || synced.current === user.id) return;
    synced.current = user.id;
    const sb = supabaseBrowser();
    const slugOf = new Map(all.filter(p => p.uuid).map(p => [p.uuid!, p.id]));
    sb.from("wishlist_items").select("product_id").not("product_id", "is", null).then(({ data, error }) => {
      if (error || !data) return;
      const remote = data.map(r => slugOf.get(r.product_id as string)).filter((x): x is string => !!x);
      setWish(prev => {
        const missing = prev.filter(id => !remote.includes(id));
        const rows = missing.map(id => getProduct(id)?.uuid).filter(Boolean).map(product_id => ({ user_id: user.id, product_id }));
        if (rows.length) void sb.from("wishlist_items").upsert(rows, { onConflict: "user_id,product_id", ignoreDuplicates: true });
        return [...remote, ...missing];
      });
    });
  }, [ready, user, all, getProduct]);
  useEffect(() => { if (!user) synced.current = ""; }, [user]);
  useEffect(() => { if (ready) save("wish", wish); }, [wish, ready]);

  // Keep tabs in sync
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "og:cart") setCart(load("cart", []));
      if (e.key === "og:wish") setWish(load("wish", []));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const addToCart = useCallback((l: CartLine) => {
    setCart(prev => {
      const key = lineKey(l);
      const found = prev.find(x => lineKey(x) === key);
      if (found) return prev.map(x => (x === found ? { ...x, qty: Math.min(STORE.maxQtyPerLine, x.qty + l.qty) } : x));
      return [...prev, l];
    });
    setBump(b => b + 1);
    showToast(bag.added(getProduct(l.id)?.name ?? ""));
  }, [showToast, getProduct, bag]);

  const setQty = useCallback((key: string, qty: number) => {
    setCart(prev => qty < 1
      ? prev.filter(x => lineKey(x) !== key)
      : prev.map(x => (lineKey(x) === key ? { ...x, qty: Math.min(STORE.maxQtyPerLine, qty) } : x)));
  }, []);

  const removeLine = useCallback((key: string) => {
    setCart(prev => {
      const line = prev.find(x => lineKey(x) === key);
      if (line) showToast(bag.removed(getProduct(line.id)?.name ?? ""));
      return prev.filter(x => lineKey(x) !== key);
    });
  }, [showToast, getProduct, bag]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWish = useCallback((id: string) => {
    setWish(prev => {
      const on = !prev.includes(id);
      const uuid = getProduct(id)?.uuid;
      if (user && uuid) {
        const t = supabaseBrowser().from("wishlist_items");
        void (on ? t.upsert({ user_id: user.id, product_id: uuid }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
                 : t.delete().eq("user_id", user.id).eq("product_id", uuid));
      }
      const name = getProduct(id)?.name ?? "";
      showToast(on ? bag.wished(name) : bag.unwished(name));
      return on ? [...prev, id] : prev.filter(x => x !== id);
    });
  }, [showToast, getProduct, user, bag]);

  const value = useMemo<StoreState>(() => ({
    cart, wish, ready, panel, toast, bump,
    totals: cartTotals(cart, getProduct),
    count: cart.reduce((s, l) => s + l.qty, 0),
    addToCart, setQty, removeLine, clearCart, toggleWish, openPanel: setPanel, showToast
  }), [cart, wish, ready, panel, toast, bump, addToCart, setQty, removeLine, clearCart, toggleWish, showToast, getProduct]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}
