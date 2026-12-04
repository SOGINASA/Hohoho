export type AssessmentVerdict = 'good' | 'maybe' | 'risky';
export type ReasonKind = 'match' | 'conflict' | 'budget' | 'note';

export interface GiftAssessmentDto {
  score: number;
  verdict: AssessmentVerdict;
  reasons: { kind: ReasonKind; text: string }[];
  limitations: string | null;
}

export interface GiftAssessment {
  /** 0–100: совпадение с вишлистом, а не «вероятность понравиться» (architecture.md, раздел 10) */
  score: number;
  verdict: AssessmentVerdict;
  reasons: { kind: ReasonKind; text: string }[];
  limitations: string | null;
}

export const mapGiftAssessment = (dto: GiftAssessmentDto): GiftAssessment => ({ ...dto });

export const verdictLabel: Record<AssessmentVerdict, string> = {
  good: 'Похоже на то, что просили',
  maybe: 'Может зайти, но есть сомнения',
  risky: 'Лучше подумать ещё',
};
