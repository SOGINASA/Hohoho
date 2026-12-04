import type { GroupRole } from './group.types';

export interface MemberDto {
  user_id: string;
  display_name: string;
  avatar_ornament: number | null;
  avatar_url: string | null;
  role: GroupRole;
  wishlist_filled: boolean;
  is_me: boolean;
}

export interface Member {
  userId: string;
  displayName: string;
  avatarOrnament: number | null;
  avatarUrl: string | null;
  role: GroupRole;
  wishlistFilled: boolean;
  isMe: boolean;
}

export const mapMember = (dto: MemberDto): Member => ({
  userId: dto.user_id,
  displayName: dto.display_name,
  avatarOrnament: dto.avatar_ornament,
  avatarUrl: dto.avatar_url,
  role: dto.role,
  wishlistFilled: dto.wishlist_filled,
  isMe: dto.is_me,
});
