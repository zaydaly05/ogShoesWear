import ProductEditor from "@/components/admin/ProductEditor";

export const metadata = { title: "Add a shoe" };

export default function NewProduct() {
  return (
    <>
      <h1>Add a shoe</h1>
      <ProductEditor initial={{
        name: "", slug: "", slugLocked: false, category: "lifestyle", gender: "unisex", silhouette: "low",
        price: "", compareAt: "", badge: "New", description: "", features: "", nameAr: "", descriptionAr: "", featuresAr: "",
        sizes: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46], status: "active", lowStock: 2,
        colorways: [{ key: "new-0", name: "Original", nameAr: "الأصلي", images: [], stock: {}, reserved: {},
          palette: { upper: "#FFFFFF", toe: "#27B7DE", heel: "#FFF200", stripe: "#2B0F9A", laces: "#FFFFFF", midsole: "#FFFFFF", sole: "#27B7DE", outline: "#2B0F9A" } }]
      }} />
    </>
  );
}
