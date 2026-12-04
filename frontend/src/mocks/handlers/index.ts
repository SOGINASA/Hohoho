import { authHandlers } from './auth';
import { chatHandlers } from './chat';
import { drawHandlers } from './draw';
import { giftAssessmentHandlers } from './gift-assessment';
import { giftsHandlers } from './gifts';
import { groupsHandlers } from './groups';
import { wishlistHandlers } from './wishlist';

export const handlers = [
  ...authHandlers,
  ...groupsHandlers,
  ...wishlistHandlers,
  ...drawHandlers,
  ...chatHandlers,
  ...giftsHandlers,
  ...giftAssessmentHandlers,
];

export {
  authHandlers,
  groupsHandlers,
  wishlistHandlers,
  drawHandlers,
  chatHandlers,
  giftsHandlers,
  giftAssessmentHandlers,
};
