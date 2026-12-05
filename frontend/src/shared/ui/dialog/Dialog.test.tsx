import { render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { Dialog } from './Dialog';

describe('шторка', () => {
  it('открытая сразу при показе экрана поднимается и в StrictMode (не остаётся невидимой и не ловит касания)', async () => {
    const { container, rerender } = render(
      <StrictMode>
        <Dialog open onClose={() => {}} title="Новая группа" />
      </StrictMode>,
    );
    const dialog = container.ownerDocument.querySelector('dialog')!;
    await waitFor(() => expect(dialog.dataset.state).toBe('open'));
    expect(document.documentElement).toHaveAttribute('data-sheet-open');

    rerender(
      <StrictMode>
        <Dialog open={false} onClose={() => {}} title="Новая группа" />
      </StrictMode>,
    );
    await waitFor(() => expect(dialog.open).toBe(false));
    expect(document.documentElement).not.toHaveAttribute('data-sheet-open');
  });

  it('если экран со шторкой ушёл, страница снова листается', async () => {
    const { unmount } = render(<Dialog open onClose={() => {}} title="Шторка" />);
    expect(document.documentElement).toHaveAttribute('data-sheet-open');
    unmount();
    await waitFor(() => expect(document.documentElement).not.toHaveAttribute('data-sheet-open'));
  });
});
