import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import { mapGroup, type Group } from '@/entities/group';
import { getErrorMessage } from '@/shared/api';
import { fromDateInput, toDateInput } from '@/shared/lib/date';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { useCreateGroup } from '../model/use-create-group';
import {
  budgetToMinor,
  validateGroupForm,
  type GroupFormErrors,
  type GroupFormValues,
} from '../model/validate-group-form';
import { BudgetField } from './BudgetField';
import { GroupDateFields } from './GroupDateFields';

const inDays = (days: number) => toDateInput(new Date(Date.now() + days * 86_400_000).toISOString());

export function CreateGroupForm({ onCreated }: { onCreated: (group: Group) => void }) {
  const t = useTranslation();
  const [values, setValues] = useState<GroupFormValues>({
    name: '',
    budget: '10 000',
    currency: 'KZT',
    drawDate: inDays(7),
    exchangeDate: inDays(14),
  });
  const [errors, setErrors] = useState<GroupFormErrors>({});
  const create = useCreateGroup();
  const patch = (next: Partial<GroupFormValues>) => setValues((current) => ({ ...current, ...next }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateGroupForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    create.mutate(
      {
        name: values.name,
        budgetMinor: budgetToMinor(values.budget),
        currency: values.currency,
        drawAt: fromDateInput(values.drawDate),
        exchangeAt: fromDateInput(values.exchangeDate),
      },
      { onSuccess: (response) => onCreated(mapGroup(response.group)) },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <FormField
        label={t('Название')}
        hint={t('Например: «Офис, 3 этаж», «Группа ВТ-2301», «Семья Ахметовых»')}
        error={errors.name}
      >
        <Input
          value={values.name}
          maxLength={60}
          onChange={(event) => patch({ name: event.target.value })}
          autoFocus
        />
      </FormField>
      <BudgetField budget={values.budget} currency={values.currency} error={errors.budget} onChange={patch} />
      <GroupDateFields
        drawDate={values.drawDate}
        exchangeDate={values.exchangeDate}
        errors={errors}
        onChange={patch}
      />
      {create.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(create.error)}
        </p>
      )}
      <div className="pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button type="submit" loading={create.isPending} block>
          {t('Создать группу')}
        </Button>
      </div>
    </form>
  );
}
