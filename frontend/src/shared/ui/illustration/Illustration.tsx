import { env } from '../../config';
import { cn } from '../../lib/classnames';
import { illustrations, type IllustrationName, type IllustrationSpec } from './manifest';
import { findIllustration } from './registry';

interface Props {
  name?: IllustrationName;
  spec?: IllustrationSpec;
  className?: string;
  /** Иллюстрации декоративные: смысл всегда продублирован текстом рядом */
  alt?: string;
  eager?: boolean;
}

export function Illustration({ name, spec: specProp, className, alt = '', eager }: Props) {
  const spec = specProp ?? (name ? illustrations[name] : undefined);
  if (!spec) return null;
  const found = findIllustration(spec.file);
  // cn не сливает конфликтующие классы: если ширину задали снаружи, свою w-full не ставим
  const width = /(^|\s)([\w-]+:)*w-/.test(className ?? '') ? '' : 'w-full';
  // Так же с высотой: заданная снаружи h-… не должна проигрывать h-auto
  const height = /(^|\s)([\w-]+:)*h-/.test(className ?? '') ? '' : 'h-auto';

  if (found) {
    return (
      <img
        src={found.src}
        srcSet={found.src2x ? `${found.src} 1x, ${found.src2x} 2x` : undefined}
        alt={alt}
        aria-hidden={alt ? undefined : true}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        style={{ aspectRatio: spec.ratio }}
        className={cn('block object-contain select-none', height, width, className)}
        draggable={false}
      />
    );
  }

  // Картинки ещё нет. В проде просто ничего не рисуем: рядом всегда есть текст.
  if (!env.isDev) return null;

  // В dev держим место и подписываем, какой файл сюда положить
  return (
    <div
      aria-hidden
      style={{ aspectRatio: spec.ratio }}
      className={cn(
        'grid place-items-center rounded-[var(--radius-card)] border border-dashed border-control/60 bg-raised/60 p-3 text-center',
        width,
        className,
      )}
    >
      <span className="text-xs leading-tight text-muted">
        <b className="block font-semibold text-accent">{spec.id}</b>
        {spec.file}
        <span className="mt-1 block opacity-80">{spec.note}</span>
      </span>
    </div>
  );
}
