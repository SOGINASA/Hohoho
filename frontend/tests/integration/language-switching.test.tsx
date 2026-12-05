import { act, screen, waitFor, within } from '@testing-library/react';
import { LOCALE_STORAGE_KEY } from '@/shared/lib/i18n';
import { renderApp, signInAs } from '../render-with-providers';

describe('переключение русского и казахского', () => {
  it('переводит главную страницу, таблицу и вопросы без перезагрузки', async () => {
    const { user } = renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Тайный Санта без бумажек и спойлеров' });
    await user.click(screen.getByRole('button', { name: 'Қазақша' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Қағазсыз, құпиясы сақталған Құпия Санта' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Топта кім қандай деректерді көреді' })).toBeInTheDocument();
    expect(screen.getByText('Біреу тілектерін толтырмаса ше?')).toBeInTheDocument();
    expect(screen.getByText('Жақындарыңды шақыр')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Қазақша' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(document.title).toContain('Қағазсыз'));
    await user.click(screen.getByRole('button', { name: 'Русский' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Тайный Санта без бумажек и спойлеров' }),
    ).toBeInTheDocument();
  });

  it('сохраняет введённое и переводит уже показанные ошибки формы', async () => {
    const { user } = renderApp('/sign-up');
    await user.click(await screen.findByRole('button', { name: 'Қазақша' }));
    await user.type(screen.getByLabelText('Аты'), 'Получатель');
    await user.type(screen.getByLabelText('Пошта'), 'locale@example.kz');
    await user.type(screen.getByLabelText('Құпиясөз'), '123');
    await user.click(screen.getByRole('button', { name: 'Аккаунт құру' }));
    expect(screen.getByText('Құпиясөз кемінде 6 таңбадан тұруы керек')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Русский' }));
    expect(screen.getByLabelText('Имя')).toHaveValue('Получатель');
    expect(screen.getByLabelText('Почта')).toHaveValue('locale@example.kz');
    expect(screen.getByLabelText('Пароль')).toHaveValue('123');
    expect(screen.getByText('Пароль — минимум 6 символов')).toBeInTheDocument();
  });

  it('переводит профиль, настройки и навигацию, сохраняя имя пользователя', async () => {
    await signInAs('organizer');
    const { user, router } = renderApp('/profile');
    await screen.findByRole('heading', { name: 'Язык интерфейса' });
    const settings = screen.getByRole('heading', { name: 'Язык интерфейса' }).closest('section')!;
    const name = screen.getByLabelText('Имя');
    const originalName = (name as HTMLInputElement).value;
    await user.click(within(settings).getByRole('button', { name: 'Қазақша' }));
    expect(screen.getByRole('heading', { name: 'Интерфейс тілі' })).toBeInTheDocument();
    expect(screen.getByText('Жібермеу')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Қар' })).toBeInTheDocument();
    expect(screen.getByLabelText('Аты')).toHaveValue(originalName);
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('kk');
    await act(() => router.navigate('/groups'));
    expect(await screen.findByRole('heading', { name: 'Менің топтарым' })).toBeInTheDocument();
  });
});
