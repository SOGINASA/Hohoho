import { useTranslation } from '@/shared/lib/i18n';
import { useRef } from 'react';
import { getErrorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/classnames';
import { Avatar } from '@/shared/ui/avatar';
import { Icon } from '@/shared/ui/icon';
import { ORNAMENT_COUNT } from '@/shared/ui/illustration';
import { Spinner } from '@/shared/ui/spinner';
import { toast } from '@/shared/ui/toast';
import { useEditProfile, useUploadAvatar } from '../model/use-edit-profile';

const ornamentNames = [
  'Шишка',
  'Сосулька',
  'Часы',
  'Ракета',
  'Грибок',
  'Кукуруза',
  'Сова',
  'Домик',
  'Звезда',
  'Огурчик',
  'Рыбка',
  'Белка',
];

/** Аватар — ёлочная игрушка из бабушкиной коробки (A04) или своё фото */
export function AvatarPicker({
  name,
  current,
  photoUrl,
}: {
  name: string;
  current: number | null;
  photoUrl: string | null;
}) {
  const t = useTranslation();
  const edit = useEditProfile();
  const upload = useUploadAvatar();
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = (ornament: number) =>
    edit.mutate(
      { avatarOrnament: ornament },
      { onError: (error) => toast(getErrorMessage(error), 'danger') },
    );

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 px-4 text-[13px] font-medium text-muted">
        {t('Аватар — игрушка из бабушкиной коробки')}
      </legend>
      <div className="overflow-hidden rounded-[var(--radius-card)] bg-raised shadow-card">
        <div className="grid grid-cols-6 gap-1.5 p-3 sm:grid-cols-12">
          {Array.from({ length: ORNAMENT_COUNT }, (_, i) => i + 1).map((ornament) => {
            const selected = current === ornament && !photoUrl;
            return (
              <button
                key={ornament}
                type="button"
                aria-pressed={selected}
                aria-label={t(ornamentNames[ornament - 1] ?? '')}
                disabled={edit.isPending}
                onClick={() => pick(ornament)}
                className={cn(
                  'grid aspect-square place-items-center rounded-full transition-[box-shadow,transform] duration-200 active:scale-90',
                  selected ? 'shadow-[0_0_0_2.5px_var(--accent)]' : '',
                )}
              >
                <Avatar name={t(ornamentNames[ornament - 1] ?? '')} ornament={ornament} size="md" />
              </button>
            );
          })}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file)
              upload.mutate(file, {
                onError: (error) =>
                  toast(getErrorMessage(error, t('Не получилось загрузить фото')), 'danger'),
              });
            event.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="press relative flex min-h-[50px] w-full items-center gap-3 px-4 text-[17px] text-accent before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:origin-top before:scale-y-50 before:bg-separator"
        >
          {upload.isPending ? <Spinner /> : <Icon name="plus" size={20} />}
          <span className="flex-1 text-left">{t('Своё фото')}</span>
          {photoUrl && <Avatar name={name} src={photoUrl} size="sm" label={t('Твоё фото')} />}
        </button>
      </div>
    </fieldset>
  );
}
