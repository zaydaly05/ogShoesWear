"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getProduct } from "@/lib/products";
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

  useEffect(() => {
    setCart(load<CartLine[]>("cart", []).filter(l => getProduct(l.id)));
    setWish(load<string[]>("wish", []).filter(id => getProduct(id)));
    setReady(true);
  }, []);

  useEffect(() => { if (ready) save("cart", cart); }, [cart, ready]);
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
    showToast(`Added ${getProduct(l.id)?.name} to your bag`);
  }, [showToast]);

  const setQty = useCallback((key: string, qty: number) => {
    setCart(prev => qty < 1
      ? prev.filter(x => lineKey(x) !== key)
      : prev.map(x => (lineKey(x) === key ? { ...x, qty: Math.min(STORE.maxQtyPerLine, qty) } : x)));
  }, []);

  const removeLine = useCallback((key: string) => {
    setCart(prev => {
      const line = prev.find(x => lineKey(x) === key);
      if (line) showToast(`Removed ${getProduct(line.id)?.name} from your bag`);
      return prev.filter(x => lineKey(x) !== key);
    });
  }, [showToast]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWish = useCallback((id: string) => {
    setWish(prev => {
      const on = !prev.includes(id);
      showToast(on ? `Saved ${getProduct(id)?.name}` : `Removed ${getProduct(id)?.name} from saved shoes`);
      return on ? [...prev, id] : prev.filter(x => x !== id);
    });
  }, [showToast]);

  const value = useMemo<StoreState>(() => ({
    cart, wish, ready, panel, toast, bump,
    totals: cartTotals(cart),
    count: cart.reduce((s, l) => s + l.qty, 0),
    addToCart, setQty, removeLine, clearCart, toggleWish, openPanel: setPanel, showToast
  }), [cart, wish, ready, panel, toast, bump, addToCart, setQty, removeLine, clearCart, toggleWish, showToast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}
