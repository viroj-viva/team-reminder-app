// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TelegramLink } from '../TelegramLink';

afterEach(cleanup);

describe('TelegramLink', () => {
  it('shows the linked state and no code button when a chat is already linked', () => {
    render(<TelegramLink linked botUsername="plc_bot" onCreateCode={vi.fn()} />);
    expect(screen.getByText(/เชื่อม Telegram แล้ว/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /ขอรหัส/ })).toBeNull();
  });

  it('asks for a code, shows it with the bot link and the delay warning', async () => {
    const onCreateCode = vi.fn().mockResolvedValue('ABCD2345');
    render(<TelegramLink linked={false} botUsername="plc_bot" onCreateCode={onCreateCode} />);
    fireEvent.click(screen.getByRole('button', { name: /ขอรหัส/ }));
    expect(await screen.findByText('ABCD2345')).toBeTruthy();
    expect(screen.getByRole('link', { name: /@plc_bot/ }).getAttribute('href')).toBe('https://t.me/plc_bot');
    expect(screen.getByText(/ไม่เกิน 30 นาที ในเวลาทำการ/)).toBeTruthy();
    expect(screen.queryByText(/15 นาที/)).toBeNull();
    expect(screen.getByText(/60 นาที/)).toBeTruthy();
  });

  it('works without a bot name configured: no link, just the instruction', async () => {
    render(<TelegramLink linked={false} onCreateCode={vi.fn().mockResolvedValue('ZZZZ9999')} />);
    fireEvent.click(screen.getByRole('button', { name: /ขอรหัส/ }));
    expect(await screen.findByText('ZZZZ9999')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows an error and allows retry when creating the code fails', async () => {
    const onCreateCode = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce('QQQQ2222');
    render(<TelegramLink linked={false} onCreateCode={onCreateCode} />);
    fireEvent.click(screen.getByRole('button', { name: /ขอรหัส/ }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /ขอรหัส/ }));
    expect(await screen.findByText('QQQQ2222')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
