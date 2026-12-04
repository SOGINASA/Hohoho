import { cn } from '../../lib/classnames';
import { Icon } from '../icon';
import { useToastStore } from './toast.store';

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--tabbar-gap)+12px)] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.tone === 'danger' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-[var(--radius-control)] py-2 pr-2 pl-4 shadow-lifted motion-safe:animate-[rise_220ms_var(--ease-out)]',
            item.tone === 'danger' ? 'bg-danger text-white' : 'bg-chrome text-on-chrome',
          )}
        >
          {item.tone === 'success' && <Icon name="check" size={20} />}
          <span className="flex-1 text-sm">{item.text}</span>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            className="grid size-9 place-items-center rounded-full opacity-80 hover:opacity-100"
          >
            <Icon name="close" size={18} label="Скрыть" />
          </button>
        </div>
      ))}
    </div>
  );
}
