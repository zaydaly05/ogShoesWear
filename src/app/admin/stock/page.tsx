import StockImport from "@/components/admin/StockImport";

export const metadata = { title: "Stock sheet" };

export default function StockSheet() {
  return (
    <>
      <header className="page-head">
        <div>
          <h1>Stock sheet</h1>
          <p className="lede">Update every size at once after a delivery from your supplier, or after counting the shelf.</p>
        </div>
      </header>
      <ol className="stock-steps">
        <li className="panel">
          <h2>Download your stock</h2>
          <p>A spreadsheet with one row per shoe, colour and size. It opens in Excel or Google Sheets.</p>
          <a className="btn btn-primary" href="/admin/stock/export" download>Download stock sheet</a>
        </li>
        <li className="panel">
          <h2>Fill in the new counts</h2>
          <ul className="stock-help">
            <li><strong>Pairs arrived</strong>: pairs that just came in. They&apos;re added to what&apos;s on the shelf.</li>
            <li><strong>Counted on shelf</strong>: the number you counted. It replaces what&apos;s on the shelf. Count every pair, including ones set aside for orders you haven&apos;t sent yet.</li>
            <li>Fill one of the two per row, and leave rows with no change empty. You can also change <strong>Low-stock alert at</strong>.</li>
            <li>Don&apos;t change the SKU column. Save as CSV.</li>
          </ul>
        </li>
        <li className="panel">
          <h2>Upload it</h2>
          <p>You&apos;ll see every change before anything is saved.</p>
          <StockImport />
        </li>
      </ol>
      <p className="fine-print">Customers waiting on a size that comes back get a notification, and you get the usual low-stock and sold-out alerts.</p>
    </>
  );
}
