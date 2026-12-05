import { useEffect, useState } from 'react';

/** Значение, которое меняется не чаще, чем раз в delay мс: для запросов по мере ввода */
export function useDebouncedValue<T>(value: T, delay = 500): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
