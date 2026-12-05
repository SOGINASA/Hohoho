import type { Currency, Money } from '@/shared/lib/money';

/** gathering — собираемся, drawn — жеребьёвка прошла, exchanged — день вручения прошёл, archived — после праздников */
export type GroupPhase = 'gathering' | 'drawn' | 'exchanged' | 'archived';
export type GroupRole = 'organizer' | 'member';

export interface GroupDto {
  id: string;
  name: string;
  budget_minor: number;
  currency: Currency;
  draw_at: string;
  exchange_at: string;
  timezone: string;
  phase: GroupPhase;
  my_role: GroupRole;
  member_count: number;
  invite_code: string;
  organizer_name: string;
  my_wishlist_filled: boolean;
  /** Раскрытие пар после вручения. Старый бэкенд может не прислать — считаем, что раскрытия нет. */
  reveal?: RevealStateDto;
}

export interface RevealStateDto {
  revealed: boolean;
  /** Наступил день вручения и жеребьёвка была */
  available: boolean;
  votes: number;
  my_vote: boolean;
}

export interface RevealState {
  revealed: boolean;
  available: boolean;
  votes: number;
  myVote: boolean;
}

export const mapRevealState = (dto: RevealStateDto | undefined): RevealState => ({
  revealed: dto?.revealed ?? false,
  available: dto?.available ?? false,
  votes: dto?.votes ?? 0,
  myVote: dto?.my_vote ?? false,
});

export interface Group {
  id: string;
  name: string;
  budget: Money;
  drawAt: string;
  exchangeAt: string;
  timezone: string;
  phase: GroupPhase;
  myRole: GroupRole;
  isOrganizer: boolean;
  memberCount: number;
  inviteCode: string;
  organizerName: string;
  myWishlistFilled: boolean;
  reveal: RevealState;
}

export const mapGroup = (dto: GroupDto): Group => ({
  id: dto.id,
  name: dto.name,
  budget: { amountMinor: dto.budget_minor, currency: dto.currency },
  drawAt: dto.draw_at,
  exchangeAt: dto.exchange_at,
  timezone: dto.timezone,
  phase: dto.phase,
  myRole: dto.my_role,
  isOrganizer: dto.my_role === 'organizer',
  memberCount: dto.member_count,
  inviteCode: dto.invite_code,
  organizerName: dto.organizer_name,
  myWishlistFilled: dto.my_wishlist_filled,
  reveal: mapRevealState(dto.reveal),
});

/** Прогресс без имён пар (ТЗ, п. 7). Только для организатора. */
export interface GroupProgressDto {
  total: number;
  purchased: number;
  received: number;
  updated_at: string;
}

export interface GroupProgress {
  total: number;
  purchased: number;
  received: number;
  updatedAt: string;
}

export interface ExclusionDto {
  id: string;
  user_ids: string[];
}

/** Связка людей, которые не дарят друг другу: пара или семья */
export interface Exclusion {
  id: string;
  userIds: string[];
}

export interface InvitationDto {
  group_id: string;
  group_name: string;
  organizer_name: string;
  budget_minor: number;
  currency: Currency;
  draw_at: string;
  exchange_at: string;
  member_count: number;
  joinable: boolean;
  already_member: boolean;
}

export interface Invitation {
  groupId: string;
  groupName: string;
  organizerName: string;
  budget: Money;
  drawAt: string;
  exchangeAt: string;
  memberCount: number;
  joinable: boolean;
  alreadyMember: boolean;
}

export const mapInvitation = (dto: InvitationDto): Invitation => ({
  groupId: dto.group_id,
  groupName: dto.group_name,
  organizerName: dto.organizer_name,
  budget: { amountMinor: dto.budget_minor, currency: dto.currency },
  drawAt: dto.draw_at,
  exchangeAt: dto.exchange_at,
  memberCount: dto.member_count,
  joinable: dto.joinable,
  alreadyMember: dto.already_member,
});

export const phaseLabel: Record<GroupPhase, string> = {
  gathering: 'Собираемся',
  drawn: 'Дарим',
  exchanged: 'Вручили',
  archived: 'Архив',
};

/** Код приглашения показываем двумя тройками: K7M-QX4 */
export const formatInviteCode = (code: string) =>
  code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
