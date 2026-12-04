import { MemberRow, type Member } from '@/entities/group';
import { NudgeButton } from '@/features/invite-members';
import { Avatar } from '@/shared/ui/avatar';

export function MemberList({
  groupId,
  members,
  canNudge,
}: {
  groupId: string;
  members: Member[];
  canNudge: boolean;
}) {
  return (
    <ul className="rounded-[var(--radius-card)] bg-raised px-4 shadow-card">
      {members.map((member) => (
        <MemberRow
          key={member.userId}
          member={member}
          avatar={
            <Avatar
              name={member.displayName}
              ornament={member.avatarOrnament}
              src={member.avatarUrl}
              size="md"
            />
          }
          action={
            canNudge && !member.wishlistFilled && !member.isMe ? (
              <NudgeButton groupId={groupId} userId={member.userId} name={member.displayName} />
            ) : undefined
          }
        />
      ))}
    </ul>
  );
}
