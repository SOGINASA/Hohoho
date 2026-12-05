import { getIntlLocale, getLocale, t } from '../i18n';

const rules = new Intl.PluralRules('ru-RU');

/** plural(5, ['участник', 'участника', 'участников']) → «5 участников» */
export function plural(count: number, [one, few, many]: [string, string, string], withNumber = true): string {
  const form = rules.select(count);
  const word = getLocale() === 'kk' ? t(one) : form === 'one' ? one : form === 'few' ? few : many;
  return withNumber ? `${count.toLocaleString(getIntlLocale())} ${word}` : word;
}
