import { useTranslation } from '@/shared/lib/i18n';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { CreateGroupForm } from '@/features/create-group';
import { celebrate } from '@/shared/lib/celebrate';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { Dialog } from '@/shared/ui/dialog';
import { toast } from '@/shared/ui/toast';

/** Новая группа — шторкой поверх списка групп. Закрыли — вернулись к списку, создали — к приглашению людей. */
export function CreateGroupPage() {
  const t = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const next = useRef<string>(paths.groups);
  useDocumentTitle([t('Новая группа')]);

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      onClosed={() => navigate(next.current, { replace: true })}
      title={t('Новая группа')}
      description={t('Ты организатор и тоже участвуешь. Чужие пары не увидишь — как и все.')}
    >
      <CreateGroupForm
        onCreated={(group) => {
          next.current = paths.members(group.id);
          setOpen(false);
          celebrate();
          toast(t('«{0}» создана. Теперь позови людей', group.name), 'success');
        }}
      />
    </Dialog>
  );
}
