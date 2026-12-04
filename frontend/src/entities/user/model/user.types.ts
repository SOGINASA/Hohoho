/** Краткое представление человека в чужих ответах (участник, получатель) */
export interface PersonDto {
  display_name: string;
  avatar_ornament: number | null;
  avatar_url: string | null;
}

export interface Person {
  displayName: string;
  avatarOrnament: number | null;
  avatarUrl: string | null;
}

export const mapPerson = (dto: PersonDto): Person => ({
  displayName: dto.display_name,
  avatarOrnament: dto.avatar_ornament,
  avatarUrl: dto.avatar_url,
});
