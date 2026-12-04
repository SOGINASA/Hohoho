import { useNavigate } from 'react-router';
import { CreateGroupForm } from '@/features/create-group';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { toast } from '@/shared/ui/toast';

export function CreateGroupPage() {
  const navigate = useNavigate();
  useDocumentTitle(['Новая группа']);
  return (
    <PageContainer>
      <PageHeader
        title="Новая группа"
        description="Ты будешь организатором и тоже участвуешь в обмене. Чужие пары ты не увидишь — как и все остальные."
      />
      <CreateGroupForm
        onCreated={(group) => {
          toast('Группа готова. Теперь позови людей', 'success');
          navigate(paths.members(group.id), { replace: true });
        }}
      />
    </PageContainer>
  );
}
