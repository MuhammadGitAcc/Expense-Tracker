import { describe, it, expect } from 'vitest';
import i18n from '@/i18n';
import { notificationText } from '@/features/notifications/notificationText';

const en = i18n.getFixedT('en');
const ar = i18n.getFixedT('ar');

const stored = { title: 'Stored title', message: 'Stored message' };
const make = (params) => ({ ...stored, params });

describe('notificationText', () => {
  it('shows the stored text when there are no raw values or the code is unknown', () => {
    expect(notificationText(en, 'en', { ...stored, params: null })).toEqual(stored);
    expect(notificationText(en, 'en', make({ code: 'something_new' }))).toEqual(stored);
  });

  it('writes the weekly summary in English', () => {
    const result = notificationText(
      en,
      'en',
      make({
        code: 'weekly_summary',
        from: '2026-11-09',
        to: '2026-11-15',
        currency: 'USD',
        income: '1000.00',
        expense: '150.00',
        net: '850.00',
        topCategory: { name: 'Food', total: '100.00' },
        change: 87.5,
      }),
    );
    expect(result.title).toBe('Your week: Nov 9 - Nov 15, 2026');
    expect(result.message).toBe(
      'Income $1,000.00, expenses $150.00, net $850.00. Biggest category: Food ($100.00). Spending is up 87.5% on the week before.',
    );
  });

  it('writes the weekly summary in Arabic and leaves out what is missing', () => {
    const result = notificationText(
      ar,
      'ar',
      make({
        code: 'weekly_summary',
        from: '2026-11-09',
        to: '2026-11-15',
        currency: 'USD',
        income: '0.00',
        expense: '20.00',
        net: '-20.00',
        topCategory: null,
        change: null,
      }),
    );
    expect(result.title).toContain('أسبوعك');
    expect(result.message).toContain('المصروفات');
    expect(result.message).not.toContain('الأسبوع السابق');
  });

  it('writes a budget alert for a category and for the overall budget', () => {
    const base = { month: 11, year: 2026, spent: '250.00', amount: '200.00' };
    const category = notificationText(
      en,
      'en',
      make({ code: 'budget_exceeded', name: 'Food', ...base }),
      'USD',
    );
    expect(category.title).toBe('Budget exceeded: Food');
    expect(category.message).toBe(
      'You went over your Food budget for November 2026: $250.00 spent of $200.00.',
    );

    const overall = notificationText(
      en,
      'en',
      make({ code: 'budget_exceeded', name: null, ...base }),
      'USD',
    );
    expect(overall.title).toBe('Budget exceeded: Overall');
    expect(overall.message).toContain('your overall budget for November 2026');

    const warning = notificationText(
      ar,
      'ar',
      make({ code: 'budget_warning', name: 'Food', percentUsed: 80, ...base }),
      'USD',
    );
    expect(warning.title).toContain('تنبيه ميزانية');
  });

  it('writes recurring transactions: one run, several runs and a pause', () => {
    const base = {
      code: 'recurring_created',
      kind: 'expense',
      label: 'Gym',
      amount: '50.00',
      currency: 'USD',
      accountName: 'Wallet',
      firstDate: '2026-11-07',
      lastDate: '2026-11-10',
    };
    const single = notificationText(en, 'en', make({ ...base, count: 1 }));
    expect(single.title).toBe('Recurring expense added');
    expect(single.message).toBe('"Gym": $50.00 was taken from Wallet on Nov 7, 2026.');

    const many = notificationText(en, 'en', make({ ...base, count: 4 }));
    expect(many.title).toBe('Recurring expenses added');
    expect(many.message).toContain('4 payments of $50.00');

    expect(notificationText(ar, 'ar', make({ ...base, count: 2 })).message).toContain('دفعتان');
    expect(notificationText(ar, 'ar', make({ ...base, count: 4 })).message).toContain('4 دفعات');
    expect(notificationText(ar, 'ar', make({ ...base, count: 12 })).message).toContain('12 دفعة');

    const income = notificationText(ar, 'ar', make({ ...base, kind: 'income', count: 1 }));
    expect(income.title).toBe('تمت إضافة دخل متكرر');

    const paused = notificationText(
      en,
      'en',
      make({ code: 'recurring_paused', label: 'Gym', accountName: 'Wallet' }),
    );
    expect(paused.title).toBe('Recurring transaction paused');
    expect(paused.message).toContain('the account "Wallet" is archived');
  });
});
