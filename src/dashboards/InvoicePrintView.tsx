import type { Customer, Invoice } from "@/lib/supabase/database.types";

type Props = { invoice: Invoice; customer?: Customer };

const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);

export default function InvoicePrintView({ invoice, customer }: Props) {
  return (
    <section id="invoice-print-area" className="invoice-paper" aria-label="Printable invoice">
      <header className="invoice-header">
        <div>
          <p className="eyebrow">Daily Service Hisab</p>
          <h1>Invoice</h1>
          <p className="invoice-muted">Personal and business accounting</p>
        </div>
        <div className="invoice-meta">
          <strong>{invoice.invoice_number}</strong>
          <span>Issue date: {invoice.issue_date}</span>
          <span>Due date: {invoice.due_date || "—"}</span>
          <span className="invoice-status">{invoice.status}</span>
        </div>
      </header>

      <hr />

      <section className="invoice-customer">
        <strong>Bill to</strong>
        <p>{customer?.name || "Walk-in customer"}</p>
        {customer?.phone && <p>{customer.phone}</p>}
        {customer?.email && <p>{customer.email}</p>}
      </section>

      <h2>{invoice.title}</h2>
      <table className="invoice-table">
        <thead>
          <tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Total</th></tr>
        </thead>
        <tbody>
          {invoice.items.map((item, index) => (
            <tr key={`${item.description}-${index}`}>
              <td>{item.description}</td>
              <td>{item.quantity}</td>
              <td>{money(Number(item.unit_price))}</td>
              <td>{money(Number(item.quantity) * Number(item.unit_price))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="invoice-total-box">
        <span>Subtotal</span><strong>{money(Number(invoice.subtotal))}</strong>
        <span>Total</span><strong>{money(Number(invoice.total))}</strong>
      </div>

      {invoice.notes && <footer className="invoice-notes"><strong>Notes</strong><p>{invoice.notes}</p></footer>}
    </section>
  );
}
