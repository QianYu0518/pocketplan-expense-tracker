const STORAGE_KEY = 'pocketplan-transactions-v1';
const DEFAULT_VISIBLE_COUNT = 3;

const form = document.getElementById('transactionForm');
const descriptionInput = document.getElementById('descriptionInput');
const amountInput = document.getElementById('amountInput');
const typeInput = document.getElementById('typeInput');
const categoryInput = document.getElementById('categoryInput');
const dateInput = document.getElementById('dateInput');
const filterInput = document.getElementById('filterInput');
const clearAllButton = document.getElementById('clearAllButton');
const viewAllButton = document.getElementById('viewAllButton');

const transactionList = document.getElementById('transactionList');
const transactionTemplate = document.getElementById(
  'transactionTemplate'
);

const emptyState = document.getElementById('emptyState');
const chartEmptyState = document.getElementById(
  'chartEmptyState'
);
const chartContainer = document.getElementById(
  'chartContainer'
);

const formMessage = document.getElementById('formMessage');

let transactions = loadTransactions();
let showAllTransactions = false;
let expenseChart = null;

dateInput.value = getTodayDate();

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function loadTransactions() {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    ) ?? [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(transactions)
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-MY', {
    style: 'currency',
    currency: 'MYR'
  }).format(value);
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(`${value}T00:00:00`));
}

function updateSummary() {
  const income = transactions
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);

  const expenses = transactions
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);

  document.getElementById('incomeValue').textContent =
    formatCurrency(income);

  document.getElementById('expenseValue').textContent =
    formatCurrency(expenses);

  document.getElementById('balanceValue').textContent =
    formatCurrency(income - expenses);
}

function getFilteredTransactions() {
  const filter = filterInput.value;

  return [...transactions]
    .filter((item) => {
      return filter === 'all' || item.type === filter;
    })
    .sort((a, b) => {
      const dateDifference =
        new Date(b.date) - new Date(a.date);

      if (dateDifference !== 0) {
        return dateDifference;
      }

      return String(b.id).localeCompare(String(a.id));
    });
}

function renderTransactions() {
  transactionList.innerHTML = '';

  const filteredTransactions = getFilteredTransactions();

  const visibleTransactions = showAllTransactions
    ? filteredTransactions
    : filteredTransactions.slice(
        0,
        DEFAULT_VISIBLE_COUNT
      );

  emptyState.classList.toggle(
    'hidden',
    filteredTransactions.length > 0
  );

  document.getElementById(
    'transactionCount'
  ).textContent = `${filteredTransactions.length} ${
    filteredTransactions.length === 1
      ? 'record'
      : 'records'
  }`;

  viewAllButton.classList.toggle(
    'hidden',
    filteredTransactions.length <= DEFAULT_VISIBLE_COUNT
  );

  viewAllButton.textContent = showAllTransactions
    ? 'Show less'
    : 'View all';

  visibleTransactions.forEach((transaction) => {
    const fragment =
      transactionTemplate.content.cloneNode(true);

    const item = fragment.querySelector(
      '.transaction-item'
    );

    item.classList.add(transaction.type);

    fragment.querySelector(
      '.transaction-icon'
    ).textContent =
      transaction.type === 'income' ? '↓' : '↑';

    fragment.querySelector(
      '.transaction-description'
    ).textContent = transaction.description;

    fragment.querySelector(
      '.transaction-meta'
    ).textContent =
      `${transaction.category} • ` +
      formatDate(transaction.date);

    fragment.querySelector(
      '.transaction-amount'
    ).textContent =
      `${transaction.type === 'income' ? '+' : '-'}` +
      formatCurrency(transaction.amount);

    fragment
      .querySelector('.delete-button')
      .addEventListener('click', () => {
        deleteTransaction(transaction.id);
      });

    transactionList.appendChild(fragment);
  });

  updateSummary();
  renderExpenseChart();
}

function getExpenseCategoryTotals() {
  return transactions
    .filter((item) => item.type === 'expense')
    .reduce((totals, transaction) => {
      const category = transaction.category || 'Other';

      totals[category] =
        (totals[category] || 0) +
        transaction.amount;

      return totals;
    }, {});
}

function renderExpenseChart() {
  const categoryTotals = getExpenseCategoryTotals();
  const categories = Object.keys(categoryTotals);
  const values = Object.values(categoryTotals);

  const hasExpenses = categories.length > 0;

  chartEmptyState.classList.toggle(
    'hidden',
    hasExpenses
  );

  chartContainer.classList.toggle(
    'hidden',
    !hasExpenses
  );

  if (expenseChart) {
    expenseChart.destroy();
    expenseChart = null;
  }

  if (!hasExpenses) {
    return;
  }

  const chartCanvas =
    document.getElementById('expenseChart');

  expenseChart = new Chart(chartCanvas, {
    type: 'pie',

    data: {
      labels: categories,

      datasets: [
        {
          data: values,

          backgroundColor: [
            '#0f766e',
            '#38a89d',
            '#7bc8bf',
            '#f59e0b',
            '#ef6c5b',
            '#8b5cf6',
            '#64748b'
          ],

          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 8
        }
      ]
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,

      plugins: {
        legend: {
          position: 'bottom',

          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 18,
            color: '#354052',
            font: {
              family: 'Inter',
              size: 12,
              weight: '600'
            }
          }
        },

        tooltip: {
          callbacks: {
            label(context) {
              const value = context.raw;
              const total = context.dataset.data.reduce(
                (sum, amount) => sum + amount,
                0
              );

              const percentage =
                total === 0
                  ? 0
                  : ((value / total) * 100).toFixed(1);

              return (
                `${context.label}: ` +
                `${formatCurrency(value)} ` +
                `(${percentage}%)`
              );
            }
          }
        }
      }
    }
  });
}

function deleteTransaction(id) {
  transactions = transactions.filter(
    (item) => item.id !== id
  );

  saveTransactions();
  renderTransactions();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const amount = Number(amountInput.value);
  const description = descriptionInput.value.trim();

  if (
    !description ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    formMessage.textContent =
      'Please enter a valid description and amount.';

    return;
  }

  transactions.push({
    id:
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : String(Date.now()),

    description,
    amount,
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value
  });

  saveTransactions();

  showAllTransactions = false;
  renderTransactions();

  form.reset();

  typeInput.value = 'expense';
  categoryInput.value = 'Food';
  dateInput.value = getTodayDate();

  formMessage.textContent =
    'Transaction added successfully.';

  setTimeout(() => {
    formMessage.textContent = '';
  }, 2200);
});

filterInput.addEventListener('change', () => {
  showAllTransactions = false;
  renderTransactions();
});

viewAllButton.addEventListener('click', () => {
  showAllTransactions = !showAllTransactions;
  renderTransactions();
});

clearAllButton.addEventListener('click', () => {
  if (transactions.length === 0) {
    return;
  }

  const shouldClear = window.confirm(
    'Delete all saved transactions?'
  );

  if (shouldClear) {
    transactions = [];
    showAllTransactions = false;

    saveTransactions();
    renderTransactions();
  }
});

renderTransactions();