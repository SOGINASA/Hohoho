import { create } from 'zustand';

/** Настройки устройства, не аккаунта: снег. Хранятся в localStorage, приватного там ничего нет. */
const KEY = 'hohoho.prefs';

interface Preferences {
  snow: boolean;
}

const read = (): Preferences => {
  try {
    return { snow: true, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>) };
  } catch {
    return { snow: true };
  }
};

interface PreferencesState extends Preferences {
  setSnow: (snow: boolean) => void;
}

export const usePreferences = create<PreferencesState>((set, get) => ({
  ...read(),
  setSnow: (snow) => {
    set({ snow });
    try {
      localStorage.setItem(KEY, JSON.stringify({ snow: get().snow }));
    } catch {
      /* не страшно */
    }
  },
}));
