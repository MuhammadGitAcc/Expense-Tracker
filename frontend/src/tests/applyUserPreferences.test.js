import { describe, it, expect, beforeEach, vi } from 'vitest';
import { STORAGE_KEYS } from '@/utils/constants';
import { storage } from '@/utils/storage';

vi.mock('@/i18n', () => ({ changeLanguage: vi.fn() }));

const { changeLanguage } = await import('@/i18n');
const { applyUserPreferences } = await import('@/features/auth/applyUserPreferences');

describe('applyUserPreferences', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('uses the profile language on a device with no saved choice', () => {
    applyUserPreferences({ language: 'ar', theme: 'dark' }, vi.fn());
    expect(changeLanguage).toHaveBeenCalledWith('ar');
  });

  it('keeps the language chosen on this device', () => {
    storage.set(STORAGE_KEYS.language, 'ar');
    applyUserPreferences({ language: 'en', theme: 'dark' }, vi.fn());
    expect(changeLanguage).not.toHaveBeenCalled();
  });

  it('still applies the profile theme', () => {
    const setTheme = vi.fn();
    applyUserPreferences({ language: 'en', theme: 'dark' }, setTheme);
    expect(setTheme).toHaveBeenCalledWith('dark');
  });
});
