import { changeLanguage } from '@/i18n';
import { LANGUAGES, STORAGE_KEYS, THEMES } from '@/utils/constants';
import { storage } from '@/utils/storage';

const isSupported = (code) => LANGUAGES.some((language) => language.code === code);

/**
 * After a login: use the language and theme saved in the profile.
 * A language already chosen on this device wins over the profile, so a page reload or a new
 * login does not switch it back. The profile language is used on a device with no choice yet.
 * `setTheme` comes from useTheme() (it is a hook, so the caller passes it in).
 */
export function applyUserPreferences(user, setTheme) {
  if (!user) return;
  const hasDeviceLanguage = isSupported(storage.get(STORAGE_KEYS.language));
  if (!hasDeviceLanguage && isSupported(user.language)) {
    changeLanguage(user.language);
  }
  if (THEMES.includes(user.theme)) setTheme(user.theme);
}
