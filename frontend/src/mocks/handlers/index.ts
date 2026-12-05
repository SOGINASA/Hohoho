import { authHandlers } from './auth';
import { chatHandlers } from './chat';
import { drawHandlers } from './draw';
import { giftAssessmentHandlers } from './gift-assessment';
import { giftsHandlers } from './gifts';
import { groupsHandlers } from './groups';
import { linkPreviewHandlers } from './link-preview';
import { notificationsHandlers } from './notifications';
import { revealHandlers } from './reveal';
import { telegramHandlers } from './telegram';
import { wishlistHandlers } from './wishlist';

export const handlers = [
  // Первым: досчитывает привязку Telegram перед /auth/me
  ...telegramHandlers,
  ...authHandlers,
  ...groupsHandlers,
  ...wishlistHandlers,
  ...drawHandlers,
  ...chatHandlers,
  ...giftsHandlers,
  ...giftAssessmentHandlers,
  ...revealHandlers,
  ...linkPreviewHandlers,
  ...notificationsHandlers,
];

export {
  authHandlers,
  groupsHandlers,
  wishlistHandlers,
  drawHandlers,
  chatHandlers,
  giftsHandlers,
  giftAssessmentHandlers,
  revealHandlers,
  telegramHandlers,
  linkPreviewHandlers,
  notificationsHandlers,
};
