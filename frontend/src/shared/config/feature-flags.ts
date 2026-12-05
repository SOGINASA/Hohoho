export const featureFlags = {
  /** [ML] Помощник подарка. Бонус из ТЗ, по умолчанию выключен. */
  giftAssistant: import.meta.env.VITE_FEATURE_GIFT_ASSISTANT === 'true',
  /** Блок демо-аккаунтов на входе. С моками включён всегда; с бэкендом — для показа, если там те же аккаунты. */
  demoAccounts: import.meta.env.VITE_USE_MOCKS === 'true' || import.meta.env.VITE_DEMO_ACCOUNTS === 'true',
} as const;
