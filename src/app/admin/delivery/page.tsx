import FeeForm from "@/components/admin/FeeForm";
import { createClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format";
import { GOVERNORATES, STORE } from "@/lib/config";

export const metadata = { title: "Delivery fees" };

export default async function AdminDelivery() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("shipping_rates").select("governorate, fee");
  const rates = Object.fromEntries(GOVERNORATES.map(g => [g, STORE.shippingFee])) as Record<string, number>;
  for (const r of data ?? []) rates[r.governorate] = Number(r.fee);

  return (
    <>
      <h1>Delivery fees</h1>
      <p className="fine-print">
        What customers pay for delivery in each governorate, in EGP. Orders over {formatMoney(STORE.freeShippingOver)} always ship free.
        New fees apply to orders placed after you save; orders already placed keep their fee.
      </p>
      {error && <p className="notice notice-error">Delivery fees couldn&apos;t load. Refresh the page.</p>}
      <FeeForm rates={rates} />
    </>
  );
}
