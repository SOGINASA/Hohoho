import { Avatar } from '@/shared/ui/avatar';
import type { Person } from '../model/user.types';

type Size = 'sm' | 'md' | 'lg' | 'xl';

/** Игрушка-аватар озвучивается именем человека, а не «шишка» */
export function UserAvatar({
  person,
  size = 'md',
  decorative,
}: {
  person: Person;
  size?: Size;
  decorative?: boolean;
}) {
  return (
    <Avatar
      name={person.displayName}
      src={person.avatarUrl}
      ornament={person.avatarOrnament}
      size={size}
      label={decorative ? undefined : person.displayName}
    />
  );
}
