/** Своё назначение после жеребьёвки. Сервер отдаёт его только дарителю. */
export interface RecipientDto {
  display_name: string;
  avatar_ornament: number | null;
  avatar_url: string | null;
}

export interface Recipient {
  displayName: string;
  avatarOrnament: number | null;
  avatarUrl: string | null;
}

export const mapRecipient = (dto: RecipientDto): Recipient => ({
  displayName: dto.display_name,
  avatarOrnament: dto.avatar_ornament,
  avatarUrl: dto.avatar_url,
});
