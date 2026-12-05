import { useTranslation } from '@/shared/lib/i18n';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { celebrate } from '@/shared/lib/celebrate';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { FormField } from '@/shared/ui/form-field';
import { Icon } from '@/shared/ui/icon';
import { Textarea } from '@/shared/ui/textarea';
import { toast } from '@/shared/ui/toast';
import { useSendThanks } from '../model/use-send-thanks';

const MAX = 1000;

/** «Сказать спасибо»: пара слов Санте и, по желанию, фото подарка. Санта увидит, но имени дарителя ты не узнаешь. */
export function SendThanksDialog({ groupId }: { groupId: string }) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const fileId = useId();
  const send = useSendThanks(groupId);

  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);

  const close = () => {
    if (send.isPending) return;
    setOpen(false);
    setError(null);
  };

  const submit = () => {
    if (!text.trim()) {
      setError('Напиши хотя бы пару слов');
      return;
    }
    send.mutate(
      { text, photo },
      {
        onSuccess: () => {
          setOpen(false);
          celebrate();
          setText('');
          setPhoto(null);
          toast(t('Санта получит твоё спасибо'), 'success');
        },
        onError: (failure) => setError(getErrorMessage(failure, t('Не отправилось, попробуй ещё раз'))),
      },
    );
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} className="self-start">
        <Icon name="envelope" size={20} /> {t('Сказать спасибо')}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title={t('Спасибо Санте')}
        description={t('Санта увидит твои слова и фото. Кто он, ты узнаешь, только если пары раскроют.')}
        footer={
          <>
            <Button variant="secondary" disabled={send.isPending} onClick={close}>
              {t('Потом')}
            </Button>
            <Button loading={send.isPending} onClick={submit}>
              {t('Отправить')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <FormField label={t('Что хочешь сказать')} error={error}>
            <Textarea
              value={text}
              maxLength={MAX}
              rows={3}
              autoFocus
              onChange={(event) => {
                setText(event.target.value);
                if (error) setError(null);
              }}
              placeholder={t('Это ровно то, что я хотел! Спасибо!')}
            />
          </FormField>
          <input
            ref={fileInput}
            id={fileId}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              if (file && !file.type.startsWith('image/')) {
                toast(t('Нужна картинка'), 'danger');
                return;
              }
              setPhoto(file);
              event.target.value = '';
            }}
          />
          {previewUrl ? (
            <div className="relative self-start">
              <img
                src={previewUrl}
                alt={t('Выбранное фото')}
                className="max-h-48 rounded-[12px] object-cover"
              />
              <button
                type="button"
                onClick={() => setPhoto(null)}
                aria-label={t('Убрать фото')}
                className="absolute -top-2 -right-2 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full bg-text text-surface shadow-card">
                  <Icon name="close" size={16} />
                </span>
              </button>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => fileInput.current?.click()}
            >
              <Icon name="plus" size={18} /> {t('Добавить фото подарка')}
            </Button>
          )}
        </div>
      </Dialog>
    </>
  );
}
