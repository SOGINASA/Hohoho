/** Конверт показываем один раз (раздел 7, п. 21). Хранится только факт вскрытия, без имени получателя. */
const key = (viewerId: string, groupId: string) => `hohoho.envelope.${viewerId}.${groupId}`;

export const envelopeSeen = {
  get: (viewerId: string, groupId: string) => {
    try {
      return localStorage.getItem(key(viewerId, groupId)) === '1';
    } catch {
      return false;
    }
  },
  set: (viewerId: string, groupId: string) => {
    try {
      localStorage.setItem(key(viewerId, groupId), '1');
    } catch {
      /* ничего: просто покажем конверт ещё раз */
    }
  },
};
