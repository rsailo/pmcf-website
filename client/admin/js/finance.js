const STORAGE_KEY = "financeEntryDataV2";
const LEGACY_STORAGE_KEY = "financeEntryDataV1";
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const refs = {
  yearInput: document.getElementById("yearInput"),
  addYearBtn: document.getElementById("addYearBtn"),
  yearSelect: document.getElementById("yearSelect"),
  yearTitle: document.getElementById("yearTitle"),
  statusText: document.getElementById("statusText"),

  accountInput: document.getElementById("accountInput"),
  addAccountBtn: document.getElementById("addAccountBtn"),
  accountList: document.getElementById("accountList"),

  incomeAccountSelect: document.getElementById("incomeAccountSelect"),
  incomeBudgetInput: document.getElementById("incomeBudgetInput"),
  incomeMonthSelect: document.getElementById("incomeMonthSelect"),
  incomeAmountInput: document.getElementById("incomeAmountInput"),
  addIncomeEntryBtn: document.getElementById("addIncomeEntryBtn"),
  incomeList: document.getElementById("incomeList"),

  expenseAccountSelect: document.getElementById("expenseAccountSelect"),
  expenseBudgetInput: document.getElementById("expenseBudgetInput"),
  expenseMonthSelect: document.getElementById("expenseMonthSelect"),
  expenseAmountInput: document.getElementById("expenseAmountInput"),
  addExpenseEntryBtn: document.getElementById("addExpenseEntryBtn"),
  expenseList: document.getElementById("expenseList"),

  incomeTotal: document.getElementById("incomeTotal"),
  expenseTotal: document.getElementById("expenseTotal"),
  balanceTotal: document.getElementById("balanceTotal")
};

let state = loadState();

init();

function init() {
  ensureValidSelectedYear();
  renderAll();
  bindEvents();
}

function bindEvents() {
  refs.addYearBtn.addEventListener("click", addYear);
  refs.yearSelect.addEventListener("change", onChangeYear);

  refs.addAccountBtn.addEventListener("click", addAccount);
  refs.addIncomeEntryBtn.addEventListener("click", () => addEntry("income"));
  refs.addExpenseEntryBtn.addEventListener("click", () => addEntry("expense"));

  refs.accountList.addEventListener("click", onAccountAction);
  refs.incomeList.addEventListener("click", (event) => onEntryAction(event, "income"));
  refs.expenseList.addEventListener("click", (event) => onEntryAction(event, "expense"));
}

function loadState() {
  const v2Raw = localStorage.getItem(STORAGE_KEY);
  if (v2Raw) {
    try {
      const parsed = JSON.parse(v2Raw);
      if (parsed && parsed.years) {
        return normalizeState(parsed);
      }
    } catch (_) {
      // Ignore parse error and rebuild.
    }
  }

  const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (legacyRaw) {
    try {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && legacy.years) {
        return migrateLegacyState(legacy);
      }
    } catch (_) {
      // Ignore parse error and create fresh state.
    }
  }

  const currentYear = String(new Date().getFullYear());
  return {
    selectedYear: currentYear,
    years: {
      [currentYear]: makeEmptyYear()
    }
  };
}

function migrateLegacyState(legacy) {
  const years = {};

  Object.entries(legacy.years).forEach(([year, data]) => {
    const accountMap = new Map();
    const incomeEntries = [];
    const expenseEntries = [];

    (data.income?.accounts || []).forEach((account) => {
      const accountId = getOrCreateAccount(accountMap, account.name);
      (account.budgets || []).forEach((b) => {
        incomeEntries.push({
          id: uid(),
          accountId,
          budgetHead: b.name,
          month: "January",
          amount: Number(b.amount) || 0
        });
      });
    });

    (data.expense?.accounts || []).forEach((account) => {
      const accountId = getOrCreateAccount(accountMap, account.name);
      (account.budgets || []).forEach((b) => {
        expenseEntries.push({
          id: uid(),
          accountId,
          budgetHead: b.name,
          month: "January",
          amount: Number(b.amount) || 0
        });
      });
    });

    years[year] = {
      accounts: Array.from(accountMap.values()),
      incomeEntries,
      expenseEntries
    };
  });

  const migrated = {
    selectedYear: legacy.selectedYear,
    years
  };

  return normalizeState(migrated);
}

function getOrCreateAccount(accountMap, name) {
  const key = String(name || "").trim().toLowerCase();
  if (accountMap.has(key)) {
    return accountMap.get(key).id;
  }
  const account = { id: uid(), name: String(name || "General").trim() || "General" };
  accountMap.set(key, account);
  return account.id;
}

function normalizeState(raw) {
  const years = {};
  Object.entries(raw.years || {}).forEach(([year, data]) => {
    years[year] = normalizeYearData(data);
  });

  return {
    selectedYear: raw.selectedYear,
    years
  };
}

function normalizeYearData(data) {
  const accounts = Array.isArray(data.accounts)
    ? data.accounts.map((a) => ({ id: a.id || uid(), name: String(a.name || "").trim() })).filter((a) => a.name)
    : [];

  const incomeEntries = Array.isArray(data.incomeEntries)
    ? data.incomeEntries.map((e) => normalizeEntry(e))
    : [];

  const expenseEntries = Array.isArray(data.expenseEntries)
    ? data.expenseEntries.map((e) => normalizeEntry(e))
    : [];

  return {
    accounts,
    incomeEntries,
    expenseEntries
  };
}

function normalizeEntry(entry) {
  return {
    id: entry.id || uid(),
    accountId: entry.accountId,
    budgetHead: String(entry.budgetHead || "").trim(),
    month: MONTHS.includes(entry.month) ? entry.month : "January",
    amount: Number(entry.amount) || 0
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function makeEmptyYear() {
  return {
    accounts: [],
    incomeEntries: [],
    expenseEntries: []
  };
}

function ensureValidSelectedYear() {
  const allYears = Object.keys(state.years);
  if (allYears.length === 0) {
    const currentYear = String(new Date().getFullYear());
    state.years[currentYear] = makeEmptyYear();
    state.selectedYear = currentYear;
  }

  if (!state.selectedYear || !state.years[state.selectedYear]) {
    state.selectedYear = Object.keys(state.years).sort()[0];
  }

  saveState();
}

function onChangeYear() {
  state.selectedYear = refs.yearSelect.value;
  saveState();
  renderAll();
}

function addYear() {
  const year = refs.yearInput.value.trim();
  if (!/^\d{4}$/.test(year)) {
    setStatus("Enter a valid 4-digit year.");
    return;
  }

  if (!state.years[year]) {
    state.years[year] = makeEmptyYear();
  }

  state.selectedYear = year;
  refs.yearInput.value = "";
  saveState();
  renderAll();
  setStatus(`Year ${year} is ready.`);
}

function addAccount() {
  const accountName = refs.accountInput.value.trim();
  if (!accountName) {
    setStatus("Account head is required.");
    return;
  }

  const yearData = getYearData();
  const exists = yearData.accounts.some((a) => a.name.toLowerCase() === accountName.toLowerCase());
  if (exists) {
    setStatus("Account head already exists.");
    return;
  }

  yearData.accounts.push({ id: uid(), name: accountName });
  refs.accountInput.value = "";
  saveState();
  renderAll();
  setStatus("Account head added.");
}

function onAccountAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  const accountId = button.dataset.accountId;
  if (!accountId) {
    return;
  }

  if (action === "edit") {
    editAccount(accountId);
    return;
  }

  if (action === "delete") {
    deleteAccount(accountId);
  }
}

function editAccount(accountId) {
  const yearData = getYearData();
  const account = yearData.accounts.find((a) => a.id === accountId);
  if (!account) {
    setStatus("Account head not found.");
    return;
  }

  const updatedName = prompt("Edit account head:", account.name);
  if (updatedName === null) {
    return;
  }

  const cleanName = updatedName.trim();
  if (!cleanName) {
    setStatus("Account head cannot be empty.");
    return;
  }

  const duplicate = yearData.accounts.some(
    (a) => a.id !== accountId && a.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    setStatus("Another account head already uses this name.");
    return;
  }

  account.name = cleanName;
  saveState();
  renderAll();
  setStatus("Account head updated.");
}

function deleteAccount(accountId) {
  const yearData = getYearData();
  const account = yearData.accounts.find((a) => a.id === accountId);
  if (!account) {
    setStatus("Account head not found.");
    return;
  }

  const ok = confirm(
    `Delete account head \"${account.name}\"? This will remove linked income and expenditure entries.`
  );
  if (!ok) {
    return;
  }

  yearData.accounts = yearData.accounts.filter((a) => a.id !== accountId);
  yearData.incomeEntries = yearData.incomeEntries.filter((e) => e.accountId !== accountId);
  yearData.expenseEntries = yearData.expenseEntries.filter((e) => e.accountId !== accountId);

  saveState();
  renderAll();
  setStatus("Account head deleted.");
}

function addEntry(type) {
  const accountSelect = type === "income" ? refs.incomeAccountSelect : refs.expenseAccountSelect;
  const budgetInput = type === "income" ? refs.incomeBudgetInput : refs.expenseBudgetInput;
  const monthSelect = type === "income" ? refs.incomeMonthSelect : refs.expenseMonthSelect;
  const amountInput = type === "income" ? refs.incomeAmountInput : refs.expenseAmountInput;

  const accountId = accountSelect.value;
  const budgetHead = budgetInput.value.trim();
  const month = monthSelect.value;
  const amount = Number(amountInput.value);

  if (!accountId) {
    setStatus("Add account head first.");
    return;
  }

  if (!budgetHead) {
    setStatus("Budget head is required.");
    return;
  }

  if (!MONTHS.includes(month)) {
    setStatus("Choose a valid month.");
    return;
  }

  if (Number.isNaN(amount) || amount < 0) {
    setStatus("Enter a valid amount (0 or greater).");
    return;
  }

  const yearData = getYearData();
  const target = type === "income" ? yearData.incomeEntries : yearData.expenseEntries;
  target.push({
    id: uid(),
    accountId,
    budgetHead,
    month,
    amount
  });

  budgetInput.value = "";
  amountInput.value = "";
  saveState();
  renderAll();
  setStatus(`${capitalize(type)} entry added.`);
}

function onEntryAction(event, type) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const entryId = button.dataset.entryId;
  const action = button.dataset.action;
  if (!entryId) {
    return;
  }

  if (action === "edit") {
    editEntry(type, entryId);
    return;
  }

  if (action === "delete") {
    deleteEntry(type, entryId);
  }
}

function editEntry(type, entryId) {
  const yearData = getYearData();
  const entries = type === "income" ? yearData.incomeEntries : yearData.expenseEntries;
  const entry = entries.find((item) => item.id === entryId);

  if (!entry) {
    setStatus("Entry not found.");
    return;
  }

  const budgetHead = prompt("Edit budget head:", entry.budgetHead);
  if (budgetHead === null) {
    return;
  }

  const month = prompt(
    `Edit month (use full name, e.g. January):\n${MONTHS.join(", ")}`,
    entry.month
  );
  if (month === null) {
    return;
  }

  const amountText = prompt("Edit amount:", String(entry.amount));
  if (amountText === null) {
    return;
  }

  const cleanBudget = budgetHead.trim();
  const cleanMonth = month.trim();
  const cleanAmount = Number(amountText);

  if (!cleanBudget) {
    setStatus("Budget head cannot be empty.");
    return;
  }

  if (!MONTHS.includes(cleanMonth)) {
    setStatus("Invalid month name.");
    return;
  }

  if (Number.isNaN(cleanAmount) || cleanAmount < 0) {
    setStatus("Invalid amount.");
    return;
  }

  entry.budgetHead = cleanBudget;
  entry.month = cleanMonth;
  entry.amount = cleanAmount;

  saveState();
  renderAll();
  setStatus(`${capitalize(type)} entry updated.`);
}

function deleteEntry(type, entryId) {
  const yearData = getYearData();
  const key = type === "income" ? "incomeEntries" : "expenseEntries";
  const before = yearData[key].length;
  yearData[key] = yearData[key].filter((item) => item.id !== entryId);

  if (before === yearData[key].length) {
    setStatus("Entry not found.");
    return;
  }

  saveState();
  renderAll();
  setStatus(`${capitalize(type)} entry deleted.`);
}

function renderAll() {
  renderYearSelect();
  renderYearTitle();
  renderMonthSelects();
  renderAccountSelects();
  renderAccountsTable();
  renderEntriesTable("income");
  renderEntriesTable("expense");
  renderTotals();
}

function renderYearSelect() {
  const years = Object.keys(state.years).sort();
  refs.yearSelect.innerHTML = years.map((year) => `<option value="${year}">${year}</option>`).join("");
  refs.yearSelect.value = state.selectedYear;
}

function renderYearTitle() {
  refs.yearTitle.textContent = `Year: ${state.selectedYear}`;
}

function renderMonthSelects() {
  const options = MONTHS.map((month) => `<option value="${month}">${month}</option>`).join("");
  refs.incomeMonthSelect.innerHTML = options;
  refs.expenseMonthSelect.innerHTML = options;
}

function renderAccountSelects() {
  const yearData = getYearData();
  if (yearData.accounts.length === 0) {
    refs.incomeAccountSelect.innerHTML = '<option value="">No account head added</option>';
    refs.expenseAccountSelect.innerHTML = '<option value="">No account head added</option>';
    return;
  }

  const options = yearData.accounts
    .map((account) => `<option value="${account.id}">${escapeHtml(account.name)}</option>`)
    .join("");

  refs.incomeAccountSelect.innerHTML = options;
  refs.expenseAccountSelect.innerHTML = options;
}

function renderAccountsTable() {
  const yearData = getYearData();
  if (yearData.accounts.length === 0) {
    refs.accountList.innerHTML = '<p class="empty">No account head added for this year.</p>';
    return;
  }

  const rows = yearData.accounts
    .map(
      (account) => `
        <tr>
          <td>${escapeHtml(account.name)}</td>
          <td>
            <div class="action-row">
              <button class="action-btn edit-btn" data-action="edit" data-account-id="${account.id}" type="button">Edit</button>
              <button class="action-btn delete-btn" data-action="delete" data-account-id="${account.id}" type="button">Delete</button>
            </div>
          </td>
        </tr>
      `
    )
    .join("");

  refs.accountList.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Account Head</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderEntriesTable(type) {
  const yearData = getYearData();
  const entries = type === "income" ? yearData.incomeEntries : yearData.expenseEntries;
  const target = type === "income" ? refs.incomeList : refs.expenseList;

  if (entries.length === 0) {
    target.innerHTML = '<p class="empty">No entries added for this year.</p>';
    return;
  }

  const rows = entries
    .map((entry) => {
      const account = yearData.accounts.find((item) => item.id === entry.accountId);
      return `
        <tr>
          <td>${escapeHtml(account?.name || "Unknown")}</td>
          <td>${escapeHtml(entry.budgetHead)}</td>
          <td>${escapeHtml(entry.month)}</td>
          <td class="amount-cell">${formatNumber(entry.amount)}</td>
          <td>
            <div class="action-row">
              <button class="action-btn edit-btn" data-action="edit" data-entry-id="${entry.id}" type="button">Edit</button>
              <button class="action-btn delete-btn" data-action="delete" data-entry-id="${entry.id}" type="button">Delete</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  target.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Account</th>
          <th>Budget Head</th>
          <th>Month</th>
          <th>Amount</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderTotals() {
  const yearData = getYearData();
  const income = yearData.incomeEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const expense = yearData.expenseEntries.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const balance = income - expense;

  refs.incomeTotal.textContent = formatNumber(income);
  refs.expenseTotal.textContent = formatNumber(expense);
  refs.balanceTotal.textContent = formatNumber(balance);
}

function getYearData() {
  return state.years[state.selectedYear];
}

function setStatus(message) {
  refs.statusText.textContent = message;
}

function uid() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(value);
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
