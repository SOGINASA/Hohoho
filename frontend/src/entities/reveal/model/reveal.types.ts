import { mapThanks, type GiftStatus, type Thanks, type ThanksDto } from '@/entities/gift';

export interface RevealPersonDto {
  user_id: string;
  display_name: string;
  avatar_ornament: number | null;
  avatar_url: string | null;
}

export interface RevealPairDto {
  giver: RevealPersonDto;
  recipient: RevealPersonDto;
  gift_status: GiftStatus;
  thanks: ThanksDto | null;
}

export interface RevealPerson {
  userId: string;
  name: string;
  avatarOrnament: number | null;
  avatarUrl: string | null;
}

export interface RevealPair {
  giver: RevealPerson;
  recipient: RevealPerson;
  giftStatus: GiftStatus;
  thanks: Thanks | null;
}

const mapPerson = (dto: RevealPersonDto): RevealPerson => ({
  userId: dto.user_id,
  name: dto.display_name,
  avatarOrnament: dto.avatar_ornament,
  avatarUrl: dto.avatar_url,
});

export const mapRevealPair = (dto: RevealPairDto): RevealPair => ({
  giver: mapPerson(dto.giver),
  recipient: mapPerson(dto.recipient),
  giftStatus: dto.gift_status,
  thanks: mapThanks(dto.thanks),
});

/** Цепочкой: следующий даритель — тот, кому дарил предыдущий. Так раскрытие читается как история. */
export function orderAsChain(pairs: RevealPair[]): RevealPair[] {
  const byGiver = new Map(pairs.map((pair) => [pair.giver.userId, pair]));
  const ordered: RevealPair[] = [];
  const seen = new Set<string>();
  for (const start of pairs) {
    let current: RevealPair | undefined = start;
    while (current && !seen.has(current.giver.userId)) {
      seen.add(current.giver.userId);
      ordered.push(current);
      current = byGiver.get(current.recipient.userId);
    }
  }
  return ordered;
}
