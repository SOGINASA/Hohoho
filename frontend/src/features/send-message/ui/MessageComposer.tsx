import { useTranslation } from '@/shared/lib/i18n';
import { useRef, type FormEvent, type KeyboardEvent } from 'react';
import { useViewerId } from '@/shared/auth';
import { Icon } from '@/shared/ui/icon';
import { draftKey, useMessageDraftStore } from '../model/message-draft.store';
import { newClientId, useSendMessage } from '../model/use-send-message';

const MAX = 2000;

export function MessageComposer({
  groupId,
  conversationId,
  placeholder,
}: {
  groupId: string;
  conversationId: string;
  placeholder: string;
}) {
  const t = useTranslation();
  const viewerId = useViewerId();
  const key = draftKey(viewerId, groupId, conversationId);
  const text = useMessageDraftStore((state) => state.drafts[key] ?? '');
  const setDraft = useMessageDraftStore((state) => state.setDraft);
  const send = useSendMessage(groupId, conversationId);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    send.mutate({ text: trimmed.slice(0, MAX), clientId: newClientId() });
    setDraft(key, '');
    inputRef.current?.focus();
  };

  /** Enter отправляет на компьютере; на телефоне Enter — перенос строки, отправка кнопкой */
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (event.key === 'Enter' && !event.shiftKey && !coarse && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="flex items-end gap-2 px-3 pt-2 pb-2">
      <label htmlFor={`composer-${conversationId}`} className="sr-only">
        {t('Сообщение')}
      </label>
      <textarea
        id={`composer-${conversationId}`}
        ref={inputRef}
        value={text}
        maxLength={MAX}
        rows={1}
        onChange={(event) => setDraft(key, event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="max-h-40 min-h-12 flex-1 resize-none rounded-[22px] border-[0.5px] border-[color-mix(in_srgb,var(--border-control)_45%,transparent)] bg-raised shadow-card px-4 py-3 leading-6 [field-sizing:content] focus:border-accent focus:outline-none"
      />
      <button
        type="submit"
        disabled={!text.trim()}
        className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent transition-[transform,opacity] duration-100 active:scale-95 disabled:opacity-40"
      >
        <Icon name="send" size={22} label={t('Отправить')} />
      </button>
    </form>
  );
}

/** Повторить отправку неудавшегося сообщения тем же client_id — сервер не создаст дубль */
export function useRetryMessage(groupId: string, conversationId: string) {
  const send = useSendMessage(groupId, conversationId);
  return (text: string, clientId: string) => send.mutate({ text, clientId });
}
