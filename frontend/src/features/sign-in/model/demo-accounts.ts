/** Демо-аккаунты для показа: те же, что в сиде мок-бэкенда (src/mocks/db.ts). Пароль у всех один. */
export const DEMO_PASSWORD = 'demo1234';

export const demoAccounts = [
  {
    email: 'aigerim@demo.kz',
    name: 'Айгерим',
    ornament: 1,
    role: 'Организатор',
    hint: 'Ведёт обе группы: жеребьёвка, исключения, раскрытие пар',
  },
  {
    email: 'boris@demo.kz',
    name: 'Боря',
    ornament: 4,
    role: 'Участник',
    hint: 'Вишлист заполнен, можно подключить Telegram',
  },
  {
    email: 'vika@demo.kz',
    name: 'Вика',
    ornament: 7,
    role: 'Участник',
    hint: 'Ждёт подарок от Бори в «Семье»',
  },
  {
    email: 'gosha@demo.kz',
    name: 'Гоша',
    ornament: null,
    role: 'Новичок',
    hint: 'Пустой вишлист — видно подсказки и пустые экраны',
  },
] as const;
