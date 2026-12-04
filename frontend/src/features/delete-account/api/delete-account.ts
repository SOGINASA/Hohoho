import { http } from '@/shared/api';

/** DELETE /auth/deactivate — полное удаление (backend/routes/auth.py) */
export const deleteAccount = () => http<{ message: string }>('/auth/deactivate', { method: 'DELETE' });
