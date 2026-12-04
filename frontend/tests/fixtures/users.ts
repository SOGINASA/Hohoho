/** Демо-аккаунты из src/mocks/db.ts (seed) */
export const users = {
  organizer: { email: 'aigerim@demo.kz', password: 'demo1234', name: 'Айгерим' },
  boris: { email: 'boris@demo.kz', password: 'demo1234', name: 'Боря' },
  vika: { email: 'vika@demo.kz', password: 'demo1234', name: 'Вика' },
  gosha: { email: 'gosha@demo.kz', password: 'demo1234', name: 'Гоша' },
} as const;

export type DemoUser = keyof typeof users;
