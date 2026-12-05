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
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const next = useRef<string>(paths.groups);
  useDocumentTitle(['Новая группа']);

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      onClosed={() => navigate(next.current, { replace: true })}
      title="Новая группа"
      description="Ты организатор и тоже участвуешь. Чужие пары не увидишь — как и все."
    >
      <CreateGroupForm
        onCreated={(group) => {
          next.current = paths.members(group.id);
          setOpen(false);
          celebrate();
          toast(`«${group.name}» создана. Теперь позови людей`, 'success');
        }}
      />
    </Dialog>
  );
}
