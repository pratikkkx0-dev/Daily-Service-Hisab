import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FinancialEntriesPanel, { type EntryCopy } from "@/dashboards/FinancialEntriesPanel";
import { createClient } from "@/lib/supabase/client";
import type { FinancialEntry } from "@/lib/supabase/database.types";

vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

const copy: EntryCopy = {
  addExpense: "Add expense",
  addIncome: "Add income",
  income: "Income",
  expense: "Expense",
  description: "Description",
  amount: "Amount",
  date: "Date",
  type: "Type",
  mode: "Account",
  personal: "Personal",
  business: "Business",
  save: "Save entry",
  cancel: "Cancel",
  edit: "Edit",
  delete: "Delete",
  loading: "Loading...",
  loadMore: "Load more",
  retry: "Retry",
  noEntries: "No matching entries yet.",
  recentEntries: "Recent entries",
  loadFailed: "Could not load financial entries.",
  saveFailed: "Could not save this entry.",
  deleteFailed: "Could not delete this entry.",
  deleteConfirm: "Delete this financial entry?",
  recentIncome: "Loaded income",
    recentExpenses: "Loaded expenses",
    totalIncome: "Total Income",
    totalExpense: "Total Expense",
    balance: "Balance",
  };

function makeEntry(overrides: Partial<FinancialEntry> = {}): FinancialEntry {
  return {
    id: "entry-1",
    user_id: "owner-1",
    entry_mode: "personal",
    entry_type: "expense",
    description: "Groceries",
    amount: 125.5,
    occurred_on: "2026-12-15",
    created_at: "2026-12-15T12:00:00.000Z",
    business_id: null,
    ...overrides,
  };
}

function makeQuery(result: { data: unknown; error: { message: string } | null }) {
  const query: Record<string, unknown> = {};
  for (const method of ["select", "order", "range", "eq", "is", "or", "insert", "update", "delete"]) {
    query[method] = vi.fn(() => query);
  }
  query.single = vi.fn(() => Promise.resolve(result));
  query.maybeSingle = vi.fn(() => Promise.resolve(result));
  query.then = (resolve: (value: typeof result) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

function configureQueries(...queries: ReturnType<typeof makeQuery>[]) {
  const from = vi.fn(() => queries.shift());
  vi.mocked(createClient).mockReturnValue({ from } as unknown as ReturnType<typeof createClient>);
  return from;
}

function renderPanel(appMode: "personal" | "business" | "both" = "personal", dashboardTab = "home") {
  return render(<FinancialEntriesPanel appMode={appMode} dashboardTab={dashboardTab} copy={copy} />);
}

describe("FinancialEntriesPanel", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("applies account-mode filter server-side and entry-type filter client-side", async () => {
    const query = makeQuery({
      data: [makeEntry(), makeEntry({ id: "entry-income", entry_type: "income", description: "Salary" })],
      error: null,
    });
    configureQueries(query);

    renderPanel("personal", "expenses");

    expect(await screen.findByText("Groceries")).toBeTruthy();
    expect(screen.queryByText("Salary")).toBeNull();
    expect(query.eq).toHaveBeenCalledWith("entry_mode", "personal");
    expect(query.eq).not.toHaveBeenCalledWith("entry_type", "expense");
  });

  it("writes validated entry fields without a client-supplied owner ID", async () => {
    const user = userEvent.setup();
    const initialQuery = makeQuery({ data: [], error: null });
    const insertQuery = makeQuery({ data: { id: "entry-new" }, error: null });
    const refreshQuery = makeQuery({ data: [makeEntry({ id: "entry-new", description: "Tea", amount: 12.5 })], error: null });
    configureQueries(initialQuery, insertQuery, refreshQuery);

    renderPanel();
    await screen.findByText("No matching entries yet.");
    await user.click(screen.getByRole("button", { name: "Add expense" }));
    await user.type(screen.getByLabelText("Description"), "Tea");
    await user.type(screen.getByLabelText("Amount"), "12.50");
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-16" } });
    await user.click(screen.getByRole("button", { name: "Save entry" }));

    await waitFor(() => expect(insertQuery.insert).toHaveBeenCalledOnce());
    expect(insertQuery.insert).toHaveBeenCalledWith({
      entry_mode: "personal",
      entry_type: "expense",
      description: "Tea",
      amount: 12.5,
      occurred_on: "2026-12-16",
      business_id: null,
    });
    expect(await screen.findByText("Tea")).toBeTruthy();
  });

  it("allows personal entries in both mode when no business is selected", async () => {
    const user = userEvent.setup();
    const initialQuery = makeQuery({ data: [], error: null });
    const insertQuery = makeQuery({ data: { id: "entry-personal" }, error: null });
    const refreshQuery = makeQuery({ data: [makeEntry({ id: "entry-personal", description: "Chaha patti", amount: 10 })], error: null });
    configureQueries(initialQuery, insertQuery, refreshQuery);

    renderPanel("both");
    await screen.findByText("No matching entries yet.");
    await user.click(screen.getByRole("button", { name: "Add expense" }));
    await user.type(screen.getByLabelText("Description"), "Chaha patti");
    await user.type(screen.getByLabelText("Amount"), "10");
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-20" } });
    await user.click(screen.getByRole("button", { name: "Save entry" }));

    await waitFor(() => expect(insertQuery.insert).toHaveBeenCalledWith(expect.objectContaining({
      entry_mode: "personal",
      entry_type: "expense",
      description: "Chaha patti",
      amount: 10,
      occurred_on: "2026-12-20",
      business_id: null,
    })));
    expect(await screen.findByText("Chaha patti")).toBeTruthy();
  });

  it("uses a stable cursor when loading the next page", async () => {
    const firstPage = Array.from({ length: 50 }, (_, index) => makeEntry({
      id: `entry-${index}`,
      description: `Entry ${index}`,
    }));
    const firstQuery = makeQuery({ data: firstPage, error: null });
    const secondQuery = makeQuery({ data: [makeEntry({ id: "older-entry", description: "Older entry", occurred_on: "2026-12-14" })], error: null });
    configureQueries(firstQuery, secondQuery);
    const user = userEvent.setup();

    renderPanel();
    expect(await screen.findByText("Entry 0")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Older entry")).toBeTruthy();
    expect(secondQuery.or).toHaveBeenCalledWith(expect.stringContaining("id.lt.entry-49"));
    expect(secondQuery.range).toHaveBeenCalledWith(0, 49);
  });

  it("clears stale rows and offers retry after a load failure", async () => {
    const failedQuery = makeQuery({ data: null, error: { message: "offline" } });
    const retryQuery = makeQuery({ data: [makeEntry({ description: "Recovered entry" })], error: null });
    configureQueries(failedQuery, retryQuery);
    const user = userEvent.setup();

    renderPanel();
    expect(await screen.findByText(copy.loadFailed)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Recovered entry")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(copy.loadFailed)).toBeNull());
  });
});
