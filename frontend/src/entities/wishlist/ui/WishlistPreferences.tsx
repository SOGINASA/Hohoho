import { useTranslation } from '@/shared/lib/i18n';
import { splitDoNotGift, type Wishlist } from '../model/wishlist.types';

const sizeLabels = { clothing: 'Одежда', shoes: 'Обувь', ring: 'Кольцо' } as const;

/** «Что не дарить» — красным карандашом; пустые размеры получателю не показываем вовсе */
export function WishlistPreferences({ wishlist }: { wishlist: Wishlist }) {
  const t = useTranslation();
  const doNot = splitDoNotGift(wishlist.doNotGift);
  const sizes = (Object.keys(sizeLabels) as (keyof typeof sizeLabels)[]).filter((key) => wishlist.sizes[key]);

  const interests = wishlist.interests.trim();
  if (!doNot.length && !sizes.length && !interests) return null;

  return (
    <div className="flex flex-col gap-5">
      {interests && (
        <section>
          <h3 className="mb-2 font-sans text-lg font-semibold">{t('Интересы')}</h3>
          <p className="break-words">{interests}</p>
        </section>
      )}
      {doNot.length > 0 && (
        <section>
          <h3 className="mb-2 font-sans text-lg font-semibold text-danger">{t('Что не дарить')}</h3>
          <ul className="flex flex-col gap-1">
            {doNot.map((entry) => (
              <li key={entry} className="strike-pencil">
                {entry}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sizes.length > 0 && (
        <section>
          <h3 className="mb-2 font-sans text-lg font-semibold">{t('Размеры')}</h3>
          <ul className="flex flex-wrap gap-2">
            {sizes.map((key) => (
              <li key={key} className="rounded-full bg-fill px-3 py-1 text-sm">
                <span className="text-muted">{t(sizeLabels[key])}:</span>{' '}
                <b className="font-semibold">{wishlist.sizes[key]}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
