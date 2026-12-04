import { createContext, useContext } from 'react';

/** Есть ли над страницей своя шапка (внутри группы). Тогда PageHeader не рисует компактную полосу. */
export const PageChromeContext = createContext<{ hasNavBar: boolean }>({ hasNavBar: false });
export const usePageChrome = () => useContext(PageChromeContext);
