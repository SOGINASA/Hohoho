import { useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '@/shared/lib/debounce';
import { validatePublicUrl } from '@/shared/lib/url';
import { getLinkPreview } from '../api/get-link-preview';

/** Превью товара по ссылке: ждём, пока человек допишет, и не спрашиваем сервер о неверных ссылках */
export function useLinkPreview(rawUrl: string) {
  const debounced = useDebouncedValue(rawUrl.trim(), 600);
  const checked = debounced ? validatePublicUrl(debounced) : null;
  const url = checked?.ok ? checked.url.toString() : null;
  const query = useQuery({
    queryKey: ['link-preview', url],
    queryFn: ({ signal }) => getLinkPreview(url!, signal),
    enabled: Boolean(url),
    staleTime: Infinity,
    retry: false,
  });
  return { url, ...query };
}
