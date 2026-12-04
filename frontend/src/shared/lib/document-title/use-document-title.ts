import { useEffect } from 'react';

/** «(2) Чат · Офис, 3 этаж — Hohoho», где (2) — непрочитанные (раздел 7, п. 39) */
export function useDocumentTitle(parts: (string | null | undefined | false)[], unread = 0) {
  const title = parts.filter(Boolean).join(' · ');
  useEffect(() => {
    document.title = `${unread > 0 ? `(${unread}) ` : ''}${title ? `${title} — ` : ''}Hohoho`;
  }, [title, unread]);
}
