// ---------- Data (saved in browser localStorage) ----------
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];
let settings = JSON.parse(localStorage.getItem("settings")) || { opening: 0, limit: 0 };

// ---------- Elements ----------
const $ = (id) => document.getElementById(id);
const form = $("txForm");

function showPage() {
  const isTransactionsPage = window.location.hash === "#transactions";
  $("overview").classList.toggle("hidden", isTransactionsPage);
  $("transactions").classList.toggle("hidden", !isTransactionsPage);
  $("overviewNav").classList.toggle("active", !isTransactionsPage);
  $("transactionsNav").classList.toggle("active", isTransactionsPage);

  if (isTransactionsPage) {
    $("overviewNav").removeAttribute("aria-current");
    $("transactionsNav").setAttribute("aria-current", "page");
  } else {
    $("transactionsNav").removeAttribute("aria-current");
    $("overviewNav").setAttribute("aria-current", "page");
  }
}

window.addEventListener("hashchange", showPage);
showPage();

// ---------- Helpers ----------
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function saveAll() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
  localStorage.setItem("settings", JSON.stringify(settings));
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Settings ----------
$("openingBalance").value = settings.opening || "";
$("lowLimit").value = settings.limit || "";

$("saveSettings").addEventListener("click", () => {
  settings.opening = parseFloat($("openingBalance").value) || 0;
  settings.limit = parseFloat($("lowLimit").value) || 0;
  saveAll();
  render();
});

// ---------- Add / Edit ----------
$("date").valueAsDate = new Date();

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const tx = {
    id: $("editId").value || Date.now().toString(),
    date: $("date").value,
    amount: parseFloat($("amount").value),
    type: $("type").value,
    category: $("category").value,
    note: $("note").value.trim(),
  };

  if ($("editId").value) {
    transactions = transactions.map((t) => (t.id === tx.id ? tx : t));
  } else {
    transactions.push(tx);
  }

  saveAll();
  resetForm();
  render();
});

function resetForm() {
  form.reset();
  $("editId").value = "";
  $("date").valueAsDate = new Date();
  $("formTitle").textContent = "Add Transaction";
  $("submitBtn").textContent = "Add";
  $("cancelBtn").classList.add("hidden");
}

$("cancelBtn").addEventListener("click", resetForm);

function editTx(id) {
  const t = transactions.find((x) => x.id === id);
  if (!t) return;
  $("editId").value = t.id;
  $("date").value = t.date;
  $("amount").value = t.amount;
  $("type").value = t.type;
  $("category").value = t.category;
  $("note").value = t.note;
  $("formTitle").textContent = "Edit Transaction";
  $("submitBtn").textContent = "Update";
  $("cancelBtn").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteTx(id) {
  if (!confirm("Delete this transaction?")) return;
  transactions = transactions.filter((t) => t.id !== id);
  saveAll();
  render();
}

// ---------- Filters ----------
["search", "filterType", "filterMonth"].forEach((id) =>
  $(id).addEventListener("input", render)
);

$("clearFilters").addEventListener("click", () => {
  $("search").value = "";
  $("filterType").value = "all";
  $("filterMonth").value = "";
  render();
});

// ---------- Render ----------
function render() {
  // Summary uses ALL transactions (not filtered)
  const totalCredit = transactions
    .filter((t) => t.type === "credit")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalDebit = transactions
    .filter((t) => t.type === "debit")
    .reduce((sum, t) => sum + t.amount, 0);
  const balance = settings.opening + totalCredit - totalDebit;

  $("totalCredit").textContent = money(totalCredit);
  $("totalDebit").textContent = money(totalDebit);
  $("balance").textContent = money(balance);

  const isLow = settings.limit > 0 && balance < settings.limit;
  $("balanceBox").classList.toggle("low", isLow);
  $("warning").classList.toggle("hidden", !isLow);

  const categoryTotals = new Map();
  transactions.forEach((t) => {
    const category = t.category.trim();
    const totals = categoryTotals.get(category) || { credit: 0, debit: 0 };
    totals[t.type] += t.amount;
    categoryTotals.set(category, totals);
  });

  const categoryRows = Array.from(categoryTotals.entries())
    .sort(([categoryA], [categoryB]) => categoryA.localeCompare(categoryB))
    .map(([category, totals]) => {
      const net = totals.credit - totals.debit;
      const netAmount = net < 0 ? `-${money(Math.abs(net))}` : money(net);
      return `
        <tr>
          <td>${escapeHTML(category)}</td>
          <td class="amt-credit">${money(totals.credit)}</td>
          <td class="amt-debit">${money(totals.debit)}</td>
          <td class="${net >= 0 ? "amt-credit" : "amt-debit"}">${netAmount}</td>
        </tr>`;
    });

  $("categoryBody").innerHTML = categoryRows.join("");
  $("categoryEmpty").classList.toggle("hidden", categoryRows.length > 0);

  // Filtered list
  const q = $("search").value.toLowerCase();
  const typeF = $("filterType").value;
  const monthF = $("filterMonth").value;

  const list = transactions
    .filter((t) => {
      const matchText =
        t.note.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
      const matchType = typeF === "all" || t.type === typeF;
      const matchMonth = !monthF || t.date.startsWith(monthF);
      return matchText && matchType && matchMonth;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  const transactionsByCategory = new Map();
  list.forEach((t) => {
    const category = t.category.trim();
    const categoryTransactions = transactionsByCategory.get(category) || [];
    categoryTransactions.push(t);
    transactionsByCategory.set(category, categoryTransactions);
  });

  const groupedRows = Array.from(transactionsByCategory.entries())
    .sort(([categoryA], [categoryB]) => categoryA.localeCompare(categoryB))
    .map(([category, categoryTransactions]) => {
      const rows = [`<tr class="category-group"><th colspan="6">${escapeHTML(category)}</th></tr>`];

      ["credit", "debit"].forEach((type) => {
        const typeTransactions = categoryTransactions.filter((t) => t.type === type);
        if (typeTransactions.length === 0) return;

        const typeTotal = typeTransactions.reduce((sum, t) => sum + t.amount, 0);
        const typeLabel = type === "credit" ? "Credit · Money in" : "Debit · Money out";
        rows.push(`
          <tr class="type-group ${type}">
            <td colspan="6">
              <span class="tag ${type}">${typeLabel}</span>
              <span class="group-summary">${typeTransactions.length} transaction${typeTransactions.length === 1 ? "" : "s"} · ${money(typeTotal)}</span>
            </td>
          </tr>`);

        rows.push(...typeTransactions.map((t) => `
    <tr>
      <td>${t.date}</td>
      <td>${escapeHTML(t.category)}</td>
      <td>${escapeHTML(t.note) || "-"}</td>
      <td><span class="tag ${t.type}">${t.type === "credit" ? "Credit" : "Debit"}</span></td>
      <td class="amt-${t.type}">${t.type === "credit" ? "+" : "-"}${money(t.amount)}</td>
      <td class="actions">
        <button class="edit" onclick="editTx('${t.id}')">Edit</button>
        <button class="del" onclick="deleteTx('${t.id}')">Delete</button>
      </td>
    </tr>`
        ));
      });

      return rows.join("");
    });

  $("txBody").innerHTML = groupedRows.join("");

  $("empty").classList.toggle("hidden", list.length > 0);
}

render();
