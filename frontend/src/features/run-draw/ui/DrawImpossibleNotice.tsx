import { getErrorMessage, isApiError } from '@/shared/api';
import { Icon } from '@/shared/ui/icon';

/** Не «Ошибка 422», а конкретно, кто кому мешает и что сделать (раздел 7, п. 19) */
export function DrawImpossibleNotice({ error }: { error: unknown }) {
  const impossible = isApiError(error) && error.code === 'draw_impossible';
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-[var(--radius-control)] border border-danger/40 bg-[color-mix(in_srgb,var(--danger)_8%,var(--surface-raised))] p-4"
    >
      <Icon name="alert" className="mt-0.5 shrink-0 text-danger" />
      <div className="flex flex-col gap-1">
        <p className="font-semibold">
          {impossible ? 'Жеребьёвка не сходится' : 'Не получилось провести жеребьёвку'}
        </p>
        <p>{getErrorMessage(error)}</p>
        {impossible && (
          <p className="text-sm text-muted">Исключения ниже можно поправить, потом запусти ещё раз.</p>
        )}
      </div>
    </div>
  );
}
