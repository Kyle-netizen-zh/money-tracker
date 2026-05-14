const storageKey = "simpleBudgetTrackerV2";
const oldStorageKey = "simpleBudgetTrackerV1";

const baseCategories = ["日常用餐", "饮料", "零食", "交通", "购物", "娱乐", "生活", "其他"];
const categoryColors = ["#0071e3", "#5ac8fa", "#ffcc00", "#34c759", "#ff9500", "#af52de", "#8e8e93", "#c7c7cc", "#ff2d55"];

const defaultState = {
  heroTitle: "清晰管理你的每一笔支出",
  heroSubtitle: "记录预算、支出和剩余金额，让消费更有掌控感",
  budget: "",
  lastCategory: "",
  customCategory: "",
  lastDate: "",
  expenses: [],
};

const elements = {
  currentMonth: document.querySelector("#currentMonth"),
  heroTitleInput: document.querySelector("#heroTitleInput"),
  heroSubtitleInput: document.querySelector("#heroSubtitleInput"),
  budgetInput: document.querySelector("#budgetInput"),
  budgetDisplay: document.querySelector("#budgetDisplay"),
  todayDisplay: document.querySelector("#todayDisplay"),
  monthSpentDisplay: document.querySelector("#monthSpentDisplay"),
  remainingDisplay: document.querySelector("#remainingDisplay"),
  expenseForm: document.querySelector("#expenseForm"),
  expenseAmount: document.querySelector("#expenseAmount"),
  expenseCategory: document.querySelector("#expenseCategory"),
  customCategory: document.querySelector("#customCategory"),
  expenseNote: document.querySelector("#expenseNote"),
  expenseDate: document.querySelector("#expenseDate"),
  expenseMonth: document.querySelector("#expenseMonth"),
  expenseDay: document.querySelector("#expenseDay"),
  feedback: document.querySelector("#feedback"),
  categoryChart: document.querySelector("#categoryChart"),
  budgetChart: document.querySelector("#budgetChart"),
  categoryLegend: document.querySelector("#categoryLegend"),
  budgetLegend: document.querySelector("#budgetLegend"),
  dailyBars: document.querySelector("#dailyBars"),
  recordList: document.querySelector("#recordList"),
  recordToggleButton: document.querySelector("#recordToggleButton"),
  clearButton: document.querySelector("#clearButton"),
};

let state = loadState();
let recordsExpanded = false;

function loadState() {
  const saved = localStorage.getItem(storageKey);

  if (saved) {
    return parseSavedState(saved);
  }

  const oldSaved = localStorage.getItem(oldStorageKey);

  if (oldSaved) {
    return parseSavedState(oldSaved);
  }

  return { ...defaultState };
}

function parseSavedState(saved) {
  try {
    const parsed = JSON.parse(saved);
    return {
      ...defaultState,
      budget: parsed.budget || "",
      heroTitle: parsed.heroTitle || parsed.pageTitle || defaultState.heroTitle,
      heroSubtitle: parsed.heroSubtitle || parsed.pageSubtitle || defaultState.heroSubtitle,
      lastCategory: parsed.lastCategory ? normalizeCategory(parsed.lastCategory) : "",
      customCategory: normalizeCustomCategory(parsed.customCategory || ""),
      lastDate: normalizeDate(parsed.lastDate || todayISO()),
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses.map(normalizeExpense) : [],
    };
  } catch {
    return { ...defaultState };
  }
}

function normalizeExpense(expense) {
  return {
    id: expense.id || crypto.randomUUID(),
    amount: toNumber(expense.amount),
    category: normalizeCategory(expense.category),
    note: expense.note || "",
    date: normalizeDate(expense.date),
  };
}

function normalizeCategory(category) {
  const categoryMap = {
    餐饮: "日常用餐",
    食品: "日常用餐",
    服饰: "购物",
    服务费: "生活",
    租房: "生活",
    日用品: "生活",
  };

  if (baseCategories.includes(category)) {
    return category;
  }

  if (categoryMap[category]) {
    return categoryMap[category];
  }

  return normalizeCustomCategory(category) || "其他";
}

function normalizeCustomCategory(category) {
  return String(category).trim().slice(0, 12);
}

function getCategories() {
  const customCategory = normalizeCustomCategory(state?.customCategory || "");

  if (!customCategory || baseCategories.includes(customCategory)) {
    return [...baseCategories];
  }

  return [...baseCategories, customCategory];
}

function normalizeDate(date) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    return date;
  }

  return todayISO();
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function toNumber(value) {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : 0;
}

function money(value) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
  }).format(Number.isFinite(value) ? value : 0);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function isCurrentMonth(date) {
  const now = new Date();
  const expenseDate = new Date(`${date}T00:00:00`);
  return expenseDate.getFullYear() === now.getFullYear() && expenseDate.getMonth() === now.getMonth();
}

function isToday(date) {
  return date === todayISO();
}

function getTotals() {
  const budget = toNumber(state.budget);
  const currentMonthExpenses = state.expenses.filter((expense) => isCurrentMonth(expense.date));
  const todaySpent = state.expenses
    .filter((expense) => isToday(expense.date))
    .reduce((sum, expense) => sum + expense.amount, 0);
  const monthSpent = currentMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0);

  return {
    budget,
    todaySpent,
    monthSpent,
    remaining: budget - monthSpent,
  };
}

function renderMonth() {
  const now = new Date();
  elements.currentMonth.textContent = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`;
}

function renderSummary() {
  const totals = getTotals();
  elements.budgetDisplay.textContent = money(totals.budget);
  elements.todayDisplay.textContent = money(totals.todaySpent);
  elements.monthSpentDisplay.textContent = money(totals.monthSpent);
  elements.remainingDisplay.textContent = money(totals.remaining);
}

function getBudgetStats() {
  const totals = getTotals();
  const spent = Math.min(Math.max(totals.monthSpent, 0), Math.max(totals.budget, 0));
  const remaining = Math.max(totals.remaining, 0);
  const over = Math.max(totals.monthSpent - totals.budget, 0);

  if (totals.budget <= 0) {
    return [];
  }

  return [
    { category: "预算内已用", amount: spent, color: "#f5f5f7" },
    { category: "剩余可用金额", amount: remaining, color: "#2997ff" },
    { category: "超出预算", amount: over, color: "#ff453a" },
  ].filter((item) => item.amount > 0);
}

function getCategoryStats() {
  const totals = new Map(getCategories().map((category) => [category, 0]));

  state.expenses
    .filter((expense) => isCurrentMonth(expense.date))
    .forEach((expense) => {
      if (!totals.has(expense.category)) {
        totals.set(expense.category, 0);
      }

      totals.set(expense.category, totals.get(expense.category) + expense.amount);
    });

  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

function getDailyStats() {
  const totals = new Map();

  state.expenses
    .filter((expense) => isCurrentMonth(expense.date))
    .forEach((expense) => {
      totals.set(expense.date, (totals.get(expense.date) || 0) + expense.amount);
    });

  return [...totals.entries()]
    .map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function drawChart(canvas, stats, emptyText = "暂无数据", centerLabel = "") {
  const context = canvas.getContext("2d");
  const total = stats.reduce((sum, item) => sum + item.amount, 0);
  const center = canvas.width / 2;
  const outerRadius = center - 8;
  const innerRadius = outerRadius * 0.58;

  context.clearRect(0, 0, canvas.width, canvas.height);

  if (total <= 0) {
    context.beginPath();
    context.arc(center, center, outerRadius, 0, Math.PI * 2);
    context.fillStyle = "#2a2a2d";
    context.fill();
    context.fillStyle = "#a1a1a6";
    context.font = "700 16px -apple-system, BlinkMacSystemFont, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(emptyText, center, center);
    return;
  }

  let startAngle = -Math.PI / 2;

  stats.forEach((item) => {
    const color = item.color || getCategoryColor(item.category);
    const angle = (item.amount / total) * Math.PI * 2;

    context.beginPath();
    context.moveTo(center, center);
    context.arc(center, center, outerRadius, startAngle, startAngle + angle);
    context.closePath();
    context.fillStyle = color;
    context.fill();
    startAngle += angle;
  });

  context.beginPath();
  context.arc(center, center, innerRadius, 0, Math.PI * 2);
  context.fillStyle = "#1d1d1f";
  context.fill();

  if (centerLabel) {
    context.fillStyle = "#f5f5f7";
    context.font = "800 18px -apple-system, BlinkMacSystemFont, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(centerLabel, center, center);
  }
}

function renderLegend(target, stats, emptyText) {
  const total = stats.reduce((sum, item) => sum + item.amount, 0);
  target.innerHTML = "";

  if (stats.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = emptyText;
    target.append(empty);
    return;
  }

  stats.forEach((item) => {
    const row = document.createElement("li");
    row.className = "legend-item";

    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = item.color || getCategoryColor(item.category);

    const name = document.createElement("span");
    name.textContent = item.category;

    const value = document.createElement("strong");
    const percent = total > 0 ? (item.amount / total) * 100 : 0;
    value.textContent = `${money(item.amount)} · ${percent.toFixed(1)}%`;

    row.append(swatch, name, value);
    target.append(row);
  });
}

function renderRecords() {
  elements.recordList.innerHTML = "";
  elements.recordToggleButton.classList.remove("show");

  if (state.expenses.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "还没有支出记录。";
    elements.recordList.append(empty);
    return;
  }

  const visibleRecords = recordsExpanded ? state.expenses : state.expenses.slice(0, 3);

  if (state.expenses.length > 3) {
    elements.recordToggleButton.classList.add("show");
    elements.recordToggleButton.textContent = recordsExpanded ? "收起记录" : `展开剩余 ${state.expenses.length - 3} 笔`;
  }

  visibleRecords.forEach((expense) => {
    const item = document.createElement("li");
    item.className = "record-item";

    const detail = document.createElement("div");

    const title = document.createElement("p");
    title.className = "record-title";
    title.textContent = expense.note || expense.category;

    const meta = document.createElement("p");
    meta.className = "record-meta";
    meta.textContent = `${expense.category} · ${expense.date}`;

    const amount = document.createElement("span");
    amount.className = "record-amount";
    amount.textContent = money(expense.amount);

    detail.append(title, meta);
    item.append(detail, amount);
    elements.recordList.append(item);
  });
}

function renderDailyBars() {
  const stats = getDailyStats();
  elements.dailyBars.innerHTML = "";

  if (stats.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "添加支出后，这里会显示每日支出柱状图。";
    elements.dailyBars.append(empty);
    return;
  }

  const maxAmount = Math.max(...stats.map((item) => item.amount));

  stats.forEach((item) => {
    const row = document.createElement("div");
    row.className = "daily-row";

    const date = document.createElement("span");
    date.className = "daily-date";
    date.textContent = item.date.slice(5);

    const track = document.createElement("div");
    track.className = "daily-track";

    const fill = document.createElement("div");
    fill.className = "daily-fill";
    fill.style.width = `${maxAmount > 0 ? (item.amount / maxAmount) * 100 : 0}%`;
    fill.title = `${item.date} ${money(item.amount)}`;

    const amount = document.createElement("span");
    amount.className = "daily-amount";
    amount.textContent = money(item.amount);

    track.append(fill);
    row.append(date, track, amount);
    elements.dailyBars.append(row);
  });
}

function render() {
  elements.heroTitleInput.value = state.heroTitle || defaultState.heroTitle;
  elements.heroSubtitleInput.value = state.heroSubtitle || defaultState.heroSubtitle;
  elements.budgetInput.value = state.budget;
  elements.expenseCategory.value = state.lastCategory || "";
  elements.customCategory.value = state.customCategory || "";
  setDateInputs(state.lastDate || todayISO());
  renderSummary();
  const categoryStats = getCategoryStats();
  const budgetStats = getBudgetStats();
  const remaining = Math.max(getTotals().remaining, 0);
  drawChart(elements.categoryChart, categoryStats, "暂无支出");
  drawChart(elements.budgetChart, budgetStats, "先填预算", `剩余 ${money(remaining)}`);
  renderLegend(elements.categoryLegend, categoryStats, "添加记录后显示分类占比。");
  renderLegend(elements.budgetLegend, budgetStats, "填写预算后显示预算占比。");
  renderDailyBars();
  renderRecords();
}

function showFeedback(message) {
  elements.feedback.textContent = message;
  window.setTimeout(() => {
    if (elements.feedback.textContent === message) {
      elements.feedback.textContent = "";
    }
  }, 2600);
}

function addExpense(event) {
  event.preventDefault();

  const amount = toNumber(elements.expenseAmount.value);
  const category = resolveCategory();
  const date = resolveExpenseDate();

  if (amount <= 0 || !getCategories().includes(category)) {
    showFeedback("请填写金额并选择分类。");
    return;
  }

  state.expenses = [
    {
      id: crypto.randomUUID(),
      amount,
      category,
      note: elements.expenseNote.value.trim(),
      date,
    },
    ...state.expenses,
  ];
  state.lastCategory = category;
  state.lastDate = date;

  saveState();
  elements.expenseAmount.value = "";
  elements.expenseNote.value = "";
  setDateInputs(date);
  elements.expenseCategory.value = category;
  render();
  showFeedback("已添加记录。");
}

function setDateInputs(date) {
  const normalized = normalizeDate(date);
  const [, month, day] = normalized.split("-").map(Number);

  elements.expenseDate.value = normalized;
  elements.expenseMonth.value = month;
  elements.expenseDay.value = day;
}

function resolveExpenseDate() {
  const month = Number.parseInt(elements.expenseMonth.value, 10);
  const day = Number.parseInt(elements.expenseDay.value, 10);

  if (Number.isInteger(month) && Number.isInteger(day) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
    const year = new Date().getFullYear();
    const lastDay = new Date(year, month, 0).getDate();
    return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
  }

  return elements.expenseDate.value || state.lastDate || todayISO();
}

function resolveCategory() {
  const customCategory = normalizeCustomCategory(elements.customCategory.value);

  if (customCategory) {
    state.customCategory = customCategory;
    return customCategory;
  }

  return elements.expenseCategory.value;
}

function getCategoryColor(category) {
  const categoryIndex = getCategories().indexOf(category);
  return categoryColors[categoryIndex] || categoryColors[categoryColors.length - 1];
}

function bindEvents() {
  elements.heroTitleInput.addEventListener("input", () => {
    state.heroTitle = elements.heroTitleInput.value.trim() || defaultState.heroTitle;
    saveState();
  });

  elements.heroSubtitleInput.addEventListener("input", () => {
    state.heroSubtitle = elements.heroSubtitleInput.value.trim() || defaultState.heroSubtitle;
    saveState();
  });

  elements.budgetInput.addEventListener("input", () => {
    state.budget = elements.budgetInput.value;
    saveState();
    render();
  });

  elements.expenseCategory.addEventListener("change", () => {
    if (getCategories().includes(elements.expenseCategory.value)) {
      state.lastCategory = elements.expenseCategory.value;
      saveState();
    }
  });

  elements.customCategory.addEventListener("input", () => {
    state.customCategory = normalizeCustomCategory(elements.customCategory.value);

    if (state.customCategory) {
      state.lastCategory = state.customCategory;
    }

    saveState();
  });

  elements.expenseDate.addEventListener("change", () => {
    setDateInputs(elements.expenseDate.value || todayISO());
    state.lastDate = elements.expenseDate.value;
    saveState();
  });

  elements.expenseMonth.addEventListener("change", () => {
    const date = resolveExpenseDate();
    state.lastDate = date;
    setDateInputs(date);
    saveState();
  });

  elements.expenseDay.addEventListener("change", () => {
    const date = resolveExpenseDate();
    state.lastDate = date;
    setDateInputs(date);
    saveState();
  });

  elements.expenseForm.addEventListener("submit", addExpense);

  elements.recordToggleButton.addEventListener("click", () => {
    recordsExpanded = !recordsExpanded;
    renderRecords();
  });

  elements.clearButton.addEventListener("click", () => {
    const shouldClear = window.confirm("确定清空所有支出记录吗？预算会保留。");

    if (!shouldClear) {
      return;
    }

    state.expenses = [];
    recordsExpanded = false;
    saveState();
    render();
    showFeedback("记录已清空。");
  });
}

renderMonth();
bindEvents();
render();
