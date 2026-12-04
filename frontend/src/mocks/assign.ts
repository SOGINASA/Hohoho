import { db, save, uid, type DbGroup } from './db';
import { runDraw } from './draw';

/** Провести жеребьёвку в моке и создать по переписке на каждую пару */
export function performDraw(group: DbGroup) {
  const names = Object.fromEntries(db().users.map((user) => [user.id, user.full_name]));
  const result = runDraw(
    group.member_ids,
    group.exclusions.map((item) => item.user_ids),
    names,
  );
  if (!result.ok) return result;
  group.assignments = Object.fromEntries(result.pairs);
  group.gifts = Object.fromEntries(group.member_ids.map((id) => [id, 'pending' as const]));
  group.conversations = [...result.pairs].map(([giver, recipient]) => ({
    id: uid(),
    giver_id: giver,
    recipient_id: recipient,
    mitten: 1 + Math.floor(Math.random() * 6),
    messages: [],
    read_at: { giver: null, recipient: null },
  }));
  save();
  return result;
}

/** Жеребьёвка проходит сама в назначенную дату (ТЗ, п. 4) */
export function autoDrawIfDue(group: DbGroup) {
  if (!group.assignments && Date.now() >= Date.parse(group.draw_at) && group.member_ids.length >= 3) {
    performDraw(group);
  }
}
