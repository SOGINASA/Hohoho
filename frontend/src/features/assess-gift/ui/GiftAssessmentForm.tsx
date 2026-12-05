import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { GiftAssessment } from '@/entities/gift-assessment';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { SegmentedControl } from '@/shared/ui/segmented';
import { currentInput, useGiftInputStore } from '../model/gift-input.store';
import type { GiftInputKind } from '../model/gift-input.types';
import { useAssessGift } from '../model/use-assess-gift';
import { validateGiftInput } from '../model/validate-gift-input';
import { GiftDescriptionInput } from './GiftDescriptionInput';
import { GiftLinkInput } from './GiftLinkInput';
import { GiftPhotoInput } from './GiftPhotoInput';

const tabs: { kind: GiftInputKind; label: string }[] = [
  { kind: 'description', label: 'Описание' },
  { kind: 'link', label: 'Ссылка' },
  { kind: 'photo', label: 'Фото' },
];

/** Ошибка или тайм-аут ML не блокирует обмен: экран просто говорит, что помощник недоступен */
export function GiftAssessmentForm({
  groupId,
  renderResult,
}: {
  groupId: string;
  renderResult: (assessment: GiftAssessment) => ReactNode;
}) {
  const t = useTranslation();
  const state = useGiftInputStore();
  const [error, setError] = useState<string | null>(null);
  const assess = useAssessGift(groupId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = currentInput(state);
    const problem = validateGiftInput(input);
    setError(problem);
    if (!problem) assess.mutate(input);
  };

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <SegmentedControl
          label={t('Как описать подарок')}
          selected={state.kind}
          segments={tabs.map((tab) => ({
            key: tab.kind,
            label: t(tab.label),
            onSelect: () => {
              state.setKind(tab.kind);
              setError(null);
            },
          }))}
        />
        {state.kind === 'description' && <GiftDescriptionInput error={error} />}
        {state.kind === 'link' && <GiftLinkInput error={error} />}
        {state.kind === 'photo' && <GiftPhotoInput error={error} />}
        <Button type="submit" loading={assess.isPending} className="self-start">
          {t('Проверить по вишлисту')}
        </Button>
      </form>
      {assess.isError && (
        <p role="alert" className="text-muted">
          {t('Помощник сейчас не отвечает (')}
          {getErrorMessage(assess.error)}
          {t('). Это не мешает обмену — можно спросить у получателя в чате.')}
        </p>
      )}
      {assess.data && renderResult(assess.data)}
    </div>
  );
}
