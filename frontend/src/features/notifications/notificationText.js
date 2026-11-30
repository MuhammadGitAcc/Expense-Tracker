import { categoryName } from '@/utils/categoryName';
import { formatCurrency, formatPercent } from '@/utils/formatCurrency';
import { formatDate, formatMonthYear } from '@/utils/formatDate';

const SHORT_DATE = { day: 'numeric', month: 'short' };
const P = 'notifications.texts';

function weeklySummary(t, locale, params) {
  const money = (value) => formatCurrency(value, params.currency, locale);
  const range = `${formatDate(params.from, locale, SHORT_DATE)} - ${formatDate(params.to, locale)}`;

  let message = t(`${P}.weeklySummary.message`, {
    income: money(params.income),
    expense: money(params.expense),
    net: money(params.net),
  });
  if (params.topCategory) {
    message += ` ${t(`${P}.weeklySummary.topCategory`, {
      name: categoryName(t, params.topCategory.name),
      total: money(params.topCategory.total),
    })}`;
  }
  if (params.change !== null && params.change !== undefined) {
    const key = params.change === 0 ? 'same' : params.change > 0 ? 'up' : 'down';
    message += ` ${t(`${P}.weeklySummary.${key}`, {
      percent: formatPercent(Math.abs(params.change), locale),
    })}`;
  }
  return { title: t(`${P}.weeklySummary.title`, { range }), message };
}

function budgetAlert(t, locale, params, currency, level) {
  // A budget without a category is the overall budget (context "overall" in the texts).
  const context = params.name ? undefined : 'overall';
  const values = {
    context,
    name: params.name ? categoryName(t, params.name) : '',
    month: formatMonthYear(params.year, params.month, locale),
    spent: formatCurrency(params.spent, currency, locale),
    amount: formatCurrency(params.amount, currency, locale),
    percent: formatPercent(params.percentUsed, locale),
  };
  return {
    title: t(`${P}.${level}.title`, values),
    message: t(`${P}.${level}.message`, values),
  };
}

function recurringCreated(t, locale, params) {
  const kind = params.kind === 'income' ? 'Income' : 'Expense';
  const many = params.count > 1;
  const values = {
    count: params.count,
    label: categoryName(t, params.label),
    amount: formatCurrency(params.amount, params.currency, locale),
    account: params.accountName,
    date: formatDate(params.firstDate, locale),
    first: formatDate(params.firstDate, locale),
    last: formatDate(params.lastDate, locale),
  };
  return {
    title: t(`${P}.recurringCreated.title${kind}${many ? 'Many' : ''}`),
    message: t(
      many ? `${P}.recurringCreated.many${kind}` : `${P}.recurringCreated.single${kind}`,
      values,
    ),
  };
}

function recurringPaused(t, params) {
  return {
    title: t(`${P}.recurringPaused.title`),
    message: t(`${P}.recurringPaused.message`, {
      label: categoryName(t, params.label),
      account: params.accountName,
    }),
  };
}

/**
 * The title and message of a notification, written in the language of the app.
 * The backend stores the raw values in `params` (and English text as a fallback): a notification
 * without values, or with a code this app does not know, shows the stored text.
 * `currency` is the profile currency: budgets have no currency of their own.
 */
export function notificationText(t, locale, notification, currency = 'USD') {
  const { params } = notification;
  const stored = { title: notification.title, message: notification.message };
  if (!params || typeof params !== 'object') return stored;

  switch (params.code) {
    case 'weekly_summary':
      return weeklySummary(t, locale, params);
    case 'budget_warning':
      return budgetAlert(t, locale, params, currency, 'budgetWarning');
    case 'budget_exceeded':
      return budgetAlert(t, locale, params, currency, 'budgetExceeded');
    case 'recurring_created':
      return recurringCreated(t, locale, params);
    case 'recurring_paused':
      return recurringPaused(t, params);
    default:
      return stored;
  }
}
