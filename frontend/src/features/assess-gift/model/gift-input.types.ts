/** Один вид входа за раз: ссылка, фото или описание (architecture.md, раздел 10) */
export type GiftInput =
  | { kind: 'link'; url: string }
  | { kind: 'photo'; file: File | null }
  | { kind: 'description'; text: string };

export type GiftInputKind = GiftInput['kind'];
