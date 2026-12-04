export const featureFlags = {
  /** [ML] Помощник подарка. Бонус из ТЗ, по умолчанию выключен. */
  giftAssistant: import.meta.env.VITE_FEATURE_GIFT_ASSISTANT === 'true',
} as const;
