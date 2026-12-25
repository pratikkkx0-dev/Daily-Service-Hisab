"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Customer, Invoice, InvoiceItem, InvoiceStatus, Product } from "@/lib/supabase/database.types";
import InvoicePrintView from "@/dashboards/InvoicePrintView";

type Language = "en" | "hi" | "mr" | "hinglish";
type ModuleView = "customers" | "products" | "invoices";

const labels = {
  en: { customers: "Customers", products: "Products & services", invoices: "Invoices", add: "Add", edit: "Edit", delete: "Delete", cancel: "Cancel", save: "Save", loading: "Loading...", empty: "Nothing here yet.", retry: "Try again", name: "Name", phone: "Phone", email: "Email", notes: "Notes", price: "Price", unit: "Unit", active: "Active", invoiceNumber: "Invoice number", title: "Title", customer: "Customer", issueDate: "Issue date", dueDate: "Due date", status: "Status", item: "Line item", quantity: "Qty", unitPrice: "Unit price", addItem: "Add line", total: "Total", draft: "Draft", sent: "Sent", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled", noCustomer: "No customer", markPaid: "Mark paid" },
  hi: { customers: "ग्राहक", products: "उत्पाद और सेवाएँ", invoices: "चालान", add: "जोड़ें", edit: "बदलें", delete: "हटाएँ", cancel: "रद्द करें", save: "सेव करें", loading: "लोड हो रहा है...", empty: "अभी कुछ नहीं है।", retry: "फिर कोशिश करें", name: "नाम", phone: "फोन", email: "ईमेल", notes: "नोट्स", price: "कीमत", unit: "इकाई", active: "सक्रिय", invoiceNumber: "चालान नंबर", title: "शीर्षक", customer: "ग्राहक", issueDate: "जारी तारीख", dueDate: "अंतिम तारीख", status: "स्थिति", item: "लाइन आइटम", quantity: "मात्रा", unitPrice: "इकाई कीमत", addItem: "लाइन जोड़ें", total: "कुल", draft: "ड्राफ्ट", sent: "भेजा", paid: "भुगतान", overdue: "बकाया", cancelled: "रद्द", noCustomer: "कोई ग्राहक नहीं", markPaid: "भुगतान हुआ" },
  mr: { customers: "ग्राहक", products: "उत्पाद आणि सेवा", invoices: "पावत्या", add: "जोडा", edit: "बदला", delete: "हटवा", cancel: "रद्द करा", save: "जतन करा", loading: "लोड होत आहे...", empty: "अजून काही नाही.", retry: "पुन्हा प्रयत्न", name: "नाव", phone: "फोन", email: "ईमेल", notes: "नोंदी", price: "किंमत", unit: "एकक", active: "सक्रिय", invoiceNumber: "पावती क्रमांक", title: "शीर्षक", customer: "ग्राहक", issueDate: "जारी तारीख", dueDate: "अंतिम तारीख", status: "स्थिती", item: "लाइन आयटम", quantity: "प्रमाण", unitPrice: "एकक किंमत", addItem: "लाइन जोडा", total: "एकूण", draft: "ड्राफ्ट", sent: "पाठवले", paid: "भरले", overdue: "थकीत", cancelled: "रद्द", noCustomer: "ग्राहक नाही", markPaid: "भरले" },
  hinglish: { customers: "Customers", products: "Products & services", invoices: "Invoices", add: "Add karein", edit: "Edit", delete: "Delete", cancel: "Cancel", save: "Save karein", loading: "Load ho raha hai...", empty: "Abhi kuch nahi hai.", retry: "Dobara try", name: "Naam", phone: "Phone", email: "Email", notes: "Notes", price: "Price", unit: "Unit", active: "Active", invoiceNumber: "Invoice number", title: "Title", customer: "Customer", issueDate: "Issue date", dueDate: "Due date", status: "Status", item: "Line item", quantity: "Qty", unitPrice: "Unit price", addItem: "Line add karein", total: "Total", draft: "Draft", sent: "Sent", paid: "Paid", overdue: "Overdue", cancelled: "Cancelled", noCustomer: "No customer", markPaid: "Paid mark karein" },
} as const;

type Copy = (typeof labels)[Language];

type Props = { view: ModuleView; language: Language; businessId: string | null; onTabChange?: (tab: string) => void; };
type FormKind = ModuleView | null;

const currency = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(value);
const today = () => new Date().toISOString().slice(0, 10);
const statusLabel = (copy: Copy, status: InvoiceStatus) => copy[status];

export default function BusinessModulesPanel({ view, language, businessId, onTabChange }: Props) {
  const copy = labels[language];
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formKind, setFormKind] = useState<FormKind>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState("service");
  const [active, setActive] = useState(true);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceTitle, setInvoiceTitle] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [issueDate, setIssueDate] = useState(today());
  const [dueDate, setDueDate] = useState("");
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>("draft");
  const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([{ description: "", quantity: 1, unit_price: 0 }]);
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: ModuleView; id: string; label: string } | null>(null);

  useEffect(() => {
    const open = formKind !== null || deleteTarget !== null;
    if (open) {
      document.body.classList.add("sheet-open");
      return () => {
        window.setTimeout(() => {
          if (!document.querySelector(".sheet-backdrop.open, .ios-action-sheet-backdrop")) document.body.classList.remove("sheet-open");
        }, 0);
      };
    }
    window.setTimeout(() => {
      if (!document.querySelector(".sheet-backdrop.open, .ios-action-sheet-backdrop")) document.body.classList.remove("sheet-open");
    }, 0);
  }, [formKind, deleteTarget]);

  const total = useMemo(() => invoiceItems.reduce((sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unit_price), 0), [invoiceItems]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    if (!businessId) { setCustomers([]); setProducts([]); setInvoices([]); setLoading(false); return; }
    try {
      const supabase = createClient();
      if (view === "customers") {
        const result = await supabase.from("customers").select("*").eq("business_id", businessId).order("created_at", { ascending: false });
        if (result.error) throw result.error;
        setCustomers(result.data ?? []);
      } else if (view === "products") {
        const result = await supabase.from("products").select("*").eq("business_id", businessId).order("created_at", { ascending: false });
        if (result.error) throw result.error;
        setProducts(result.data ?? []);
      } else {
        const [invoiceResult, customerResult] = await Promise.all([
          supabase.from("invoices").select("*").eq("business_id", businessId).order("issue_date", { ascending: false }).order("created_at", { ascending: false }),
          supabase.from("customers").select("*").eq("business_id", businessId).order("name", { ascending: true }),
        ]);
        if (invoiceResult.error) throw invoiceResult.error;
        if (customerResult.error) throw customerResult.error;
        setInvoices((invoiceResult.data ?? []) as Invoice[]);
        setCustomers(customerResult.data ?? []);
      }
    } catch {
      setError("Could not load this module.");
    } finally {
      setLoading(false);
    }
  }, [businessId, view]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function resetForm() {
    setFormKind(null);
    setEditingId(null);
    setName(""); setPhone(""); setEmail(""); setNotes(""); setPrice(""); setUnit("service"); setActive(true);
    setInvoiceNumber(""); setInvoiceTitle(""); setCustomerId(""); setIssueDate(today()); setDueDate(""); setInvoiceStatus("draft");
    setInvoiceItems([{ description: "", quantity: 1, unit_price: 0 }]);
  }

  function openCreate(kind: ModuleView = view) {
    if (!businessId) {
      setError("Select or create a business in Profile first.");
      return;
    }
    resetForm();
    setFormKind(kind);
    if (kind === "invoices") setInvoiceNumber(`INV-${new Date().getTime().toString().slice(-6)}`);
  }

  function openEdit(kind: ModuleView, id: string) {
    resetForm();
    setFormKind(kind); setEditingId(id);
    if (kind === "customers") {
      const item = customers.find((entry) => entry.id === id); if (!item) return;
      setName(item.name); setPhone(item.phone ?? ""); setEmail(item.email ?? ""); setNotes(item.notes ?? "");
    } else if (kind === "products") {
      const item = products.find((entry) => entry.id === id); if (!item) return;
      setName(item.name); setNotes(item.description ?? ""); setPrice(String(item.price)); setUnit(item.unit); setActive(item.active);
    } else {
      const item = invoices.find((entry) => entry.id === id); if (!item) return;
      setInvoiceNumber(item.invoice_number); setInvoiceTitle(item.title); setCustomerId(item.customer_id ?? ""); setIssueDate(item.issue_date); setDueDate(item.due_date ?? ""); setInvoiceStatus(item.status); setNotes(item.notes ?? ""); setInvoiceItems(item.items.length ? item.items : [{ description: "", quantity: 1, unit_price: 0 }]);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = createClient();
    setError("");
    if (!businessId) { setError("Select a business in Profile settings first."); return; }
    try {
      if (formKind === "customers") {
        if (!name.trim()) throw new Error("Name is required");
        const payload = { business_id: businessId, name: name.trim(), phone: phone.trim() || null, email: email.trim() || null, notes: notes.trim() || null, updated_at: new Date().toISOString() };
        const result = editingId ? await supabase.from("customers").update(payload).eq("id", editingId) : await supabase.from("customers").insert(payload);
        if (result.error) throw result.error;
      } else if (formKind === "products") {
        const numericPrice = Number(price);
        if (!name.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) throw new Error("Valid product details are required");
        const payload = { business_id: businessId, name: name.trim(), description: notes.trim() || null, price: Math.round(numericPrice * 100) / 100, unit: unit.trim() || "service", active, updated_at: new Date().toISOString() };
        const result = editingId ? await supabase.from("products").update(payload).eq("id", editingId) : await supabase.from("products").insert(payload);
        if (result.error) throw result.error;
      } else if (formKind === "invoices") {
        const cleanItems = invoiceItems.filter((item) => item.description.trim() && item.quantity > 0 && item.unit_price >= 0).map((item) => ({ description: item.description.trim(), quantity: item.quantity, unit_price: Math.round(item.unit_price * 100) / 100 }));
        if (!invoiceNumber.trim() || !invoiceTitle.trim() || cleanItems.length === 0 || !issueDate) throw new Error("Invoice details are required");
        const payload = { business_id: businessId, invoice_number: invoiceNumber.trim(), title: invoiceTitle.trim(), customer_id: customerId || null, items: cleanItems, subtotal: total, total, issue_date: issueDate, due_date: dueDate || null, status: invoiceStatus, notes: notes.trim() || null, updated_at: new Date().toISOString() };
        const result = editingId ? await supabase.from("invoices").update(payload).eq("id", editingId) : await supabase.from("invoices").insert(payload);
        if (result.error) throw result.error;
      }
      resetForm();
      await load();
    } catch {
      setError("Could not save. Check the values and try again.");
    }
  }

  async function remove(kind: ModuleView, id: string) {
    try {
      const result = await createClient().from(kind).delete().eq("id", id);
      if (result.error) throw result.error;
      setDeleteTarget(null);
      await load();
    } catch { setError("Could not delete this item."); }
  }

  function updateItem(index: number, patch: Partial<InvoiceItem>) {
    setInvoiceItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }

  function markInvoicePaid(id: string) {
    openEdit("invoices", id);
    setInvoiceStatus("paid");
  }

  return (
    <section className="module-panel">
      <div className="section-heading module-section-heading module-section-heading-compact">
        <div className="module-heading-copy">
          <p className="muted module-context-copy">{businessId ? (language === 'hi' ? 'Business workspace' : language === 'mr' ? 'Business workspace' : 'Business workspace') : (language === 'hi' ? 'काम शुरू करने के लिए business चुनें या बनाएँ' : language === 'mr' ? 'सुरू करण्यासाठी business निवडा किंवा तयार करा' : language === 'hinglish' ? 'Kaam shuru karne ke liye business choose/create karein' : 'Select or create a business to get started')}</p>
        </div>
        {businessId ? <button type="button" className="entry-add-button module-add-button" onClick={() => openCreate()}><Plus size={16} />{copy.add}</button> : null}
      </div>
      {!businessId && (
        <div className="business-no-selection business-no-selection-clean" role="status">
          <div className="module-empty-icon" aria-hidden="true">🏢</div>
          <strong>{language === 'hi' ? 'कोई business workspace चुना नहीं गया' : language === 'mr' ? 'कोणताही business workspace निवडलेला नाही' : language === 'hinglish' ? 'Koi business workspace select nahi hai' : 'No business workspace selected'}</strong>
          <p>{language === 'hi' ? 'Invoices, customers और products business workspace के अंदर रहते हैं। Profile में जाकर business चुनें या बनाएँ।' : language === 'mr' ? 'Invoices, customers आणि products business workspace मध्ये असतात. Profile मध्ये जाऊन business निवडा किंवा तयार करा.' : language === 'hinglish' ? 'Invoices, customers aur products business workspace ke andar hote hain. Profile me jaakar business choose/create karein.' : 'Invoices, customers, and products live inside a business workspace. Go to Profile to select or create one.'}</p>
          <button type="button" className="primary-button" onClick={() => onTabChange?.('profile')}>{language === 'hi' ? 'Profile खोलें' : language === 'mr' ? 'Profile उघडा' : language === 'hinglish' ? 'Profile kholo' : 'Open Profile'}</button>
        </div>
      )}
      {error && <p className="error-message" role="alert">{error} <button type="button" className="text-button" onClick={() => void load()}>{copy.retry}</button></p>}
      {printingInvoice && <div className="invoice-print-shell"><div className="invoice-print-toolbar no-print"><button type="button" className="primary-button" onClick={() => window.print()}>Print / Save PDF</button><button type="button" className="text-button" onClick={() => setPrintingInvoice(null)}>Close</button></div><InvoicePrintView invoice={printingInvoice} customer={customers.find((customer) => customer.id === printingInvoice.customer_id)} /></div>}
      {formKind && <div className="sheet-backdrop open" onClick={(event) => event.target === event.currentTarget && resetForm()}><form className="module-form ios-sheet" onSubmit={save}>
        <div className="sheet-grip sheet-grip-mobile" />
        <div className="module-form-heading ios-sheet-header"><button type="button" className="text-button ios-sheet-cancel" onClick={resetForm}>{copy.cancel}</button><strong>{editingId ? copy.edit : copy.add} {formKind === "customers" ? copy.customers : formKind === "products" ? copy.products : copy.invoices}</strong><button type="submit" className="text-button ios-sheet-save" aria-label="Save">{copy.save}</button><button type="button" className="icon-button ios-sheet-close-desktop" onClick={resetForm} aria-label={copy.cancel}><X size={18} /></button></div>
        {formKind === "customers" && <div className="module-form-grid"><label>{copy.name}<input required value={name} onChange={(event) => setName(event.target.value)} /></label><label>{copy.phone}<input value={phone} onChange={(event) => setPhone(event.target.value)} /></label><label>{copy.email}<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>{copy.notes}<textarea value={notes} onChange={(event) => setNotes(event.target.value)} /></label></div>}
        {formKind === "products" && <div className="module-form-grid"><label>{copy.name}<input required value={name} onChange={(event) => setName(event.target.value)} /></label><label>{copy.price}<input required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} /></label><label>{copy.unit}<input value={unit} onChange={(event) => setUnit(event.target.value)} /></label><label>{copy.notes}<textarea value={notes} onChange={(event) => setNotes(event.target.value)} /></label><label className="checkbox-label"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />{copy.active}</label></div>}
        {formKind === "invoices" && <div className="module-form-grid"><label>{copy.invoiceNumber}<input required value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} /></label><label>{copy.title}<input required value={invoiceTitle} onChange={(event) => setInvoiceTitle(event.target.value)} /></label><label>{copy.customer}<select value={customerId} onChange={(event) => setCustomerId(event.target.value)}><option value="">{copy.noCustomer}</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label><label>{copy.status}<select value={invoiceStatus} onChange={(event) => setInvoiceStatus(event.target.value as InvoiceStatus)}>{(["draft", "sent", "paid", "overdue", "cancelled"] as InvoiceStatus[]).map((status) => <option key={status} value={status}>{statusLabel(copy, status)}</option>)}</select></label><label>{copy.issueDate}<input required type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} /></label><label>{copy.dueDate}<input type="date" min={issueDate} value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label><div className="invoice-items"><div className="module-form-heading"><strong>{copy.item}</strong><button type="button" className="text-button" onClick={() => setInvoiceItems((current) => [...current, { description: "", quantity: 1, unit_price: 0 }])}>{copy.addItem}</button></div>{invoiceItems.map((item, index) => <div className="invoice-item-row" key={`${index}-${item.description}`}><input aria-label={`${copy.item} ${index + 1}`} placeholder={copy.item} value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} /><input aria-label={copy.quantity} type="number" min="1" step="1" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })} /><input aria-label={copy.unitPrice} type="number" min="0" step="0.01" value={item.unit_price} onChange={(event) => updateItem(index, { unit_price: Number(event.target.value) })} />{invoiceItems.length > 1 && <button type="button" className="icon-button" onClick={() => setInvoiceItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={copy.delete}><Trash2 size={16} /></button>}</div>)}</div><label>{copy.notes}<textarea value={notes} onChange={(event) => setNotes(event.target.value)} /></label><strong className="invoice-total">{copy.total}: {currency(total)}</strong></div>}
        <div className="module-form-footer"><button type="button" className="text-button" onClick={resetForm}>{copy.cancel}</button><button type="submit" className="primary-button">{copy.save}</button></div>
      </form></div>}
      {!businessId ? null : loading ? <p className="muted financial-entry-status">{copy.loading}</p> : view === "customers" ? <div className="module-list">{customers.length === 0 ? <div className="module-empty-state"><div className="module-empty-icon" aria-hidden="true">👥</div><p className="module-empty-title">{copy.empty}</p><p className="muted">Add your first customer to keep billing and records in one place.</p><button type="button" className="primary-button" onClick={() => openCreate("customers")}>{copy.add}</button></div> : customers.map((customer) => <article className="module-row" key={customer.id}><div><strong>{customer.name}</strong><small>{customer.phone || customer.email || copy.noCustomer}</small></div><span className="module-row-actions"><button type="button" className="icon-button" onClick={() => openEdit("customers", customer.id)} aria-label={copy.edit}><Pencil size={16} /></button><button type="button" className="icon-button" onClick={() => setDeleteTarget({ kind: "customers", id: customer.id, label: customer.name })} aria-label={copy.delete}><Trash2 size={16} /></button></span></article>)}</div> : view === "products" ? <div className="module-list">{products.length === 0 ? <div className="module-empty-state"><div className="module-empty-icon" aria-hidden="true">📦</div><p className="module-empty-title">{copy.empty}</p><p className="muted">Add a product or service to speed up invoices.</p><button type="button" className="primary-button" onClick={() => openCreate("products")}>{copy.add}</button></div> : products.map((product) => <article className="module-row" key={product.id}><div><strong>{product.name}</strong><small>{currency(Number(product.price))} / {product.unit} · {product.active ? copy.active : "Inactive"}</small></div><span className="module-row-actions"><button type="button" className="icon-button" onClick={() => openEdit("products", product.id)} aria-label={copy.edit}><Pencil size={16} /></button><button type="button" className="icon-button" onClick={() => setDeleteTarget({ kind: "products", id: product.id, label: product.name })} aria-label={copy.delete}><Trash2 size={16} /></button></span></article>)}</div> : <div className="module-list">{invoices.length === 0 ? <div className="module-empty-state"><div className="module-empty-icon" aria-hidden="true">🧾</div><p className="module-empty-title">{copy.empty}</p><p className="muted">Create your first invoice when you are ready to bill a customer.</p><button type="button" className="primary-button" onClick={() => openCreate("invoices")}>{copy.add}</button></div> : invoices.map((invoice) => <article className="module-row" key={invoice.id}><div><strong>{invoice.invoice_number} · {invoice.title}</strong><small>{currency(Number(invoice.total))} · {statusLabel(copy, invoice.status)} · {invoice.due_date || invoice.issue_date}</small></div><span className="module-row-actions"><button type="button" className="text-button" onClick={() => setPrintingInvoice(invoice)}>Print / PDF</button><button type="button" className="icon-button" onClick={() => openEdit("invoices", invoice.id)} aria-label={copy.edit}><Pencil size={16} /></button>{invoice.status !== "paid" && <button type="button" className="text-button" onClick={() => markInvoicePaid(invoice.id)}>{copy.markPaid}</button>}<button type="button" className="icon-button" onClick={() => setDeleteTarget({ kind: "invoices", id: invoice.id, label: invoice.invoice_number })} aria-label={copy.delete}><Trash2 size={16} /></button></span></article>)}</div>}
      {deleteTarget && (
        <div className="ios-action-sheet-backdrop" role="dialog" aria-modal="true" aria-label={copy.delete} onClick={(event) => event.target === event.currentTarget && setDeleteTarget(null)}>
          <div className="ios-action-sheet">
            <div className="ios-action-sheet-group">
              <p className="ios-action-sheet-message">{copy.delete} “{deleteTarget.label}”?</p>
              <button type="button" className="ios-action-sheet-button destructive" onClick={() => void remove(deleteTarget.kind, deleteTarget.id)}>{copy.delete}</button>
            </div>
            <button type="button" className="ios-action-sheet-button cancel" onClick={() => setDeleteTarget(null)}>{copy.cancel}</button>
          </div>
        </div>
      )}
    </section>
  );
}
