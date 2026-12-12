// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { UnitsManager, unitNameError } from '../UnitsManager';
import { buildUnits } from '../../units';

afterEach(cleanup);
const units = buildUnits();

describe('unitNameError', () => {
  it.each([
    ['', 'ชื่อห้ามว่าง'], ['   ', 'ชื่อห้ามว่าง'], ['x'.repeat(41), 'ยาวเกิน'],
    ['ctev', 'ชื่อนี้อยู่แล้ว'], ['regulatory affairs team', 'ชื่อนี้อยู่แล้ว'],
  ])('rejects %j', (name, part) => expect(unitNameError(name, 'branch-02', units)).toContain(part));
  it('allows a new name and keeping a unit\'s own name', () => {
    expect(unitNameError('CTEX', 'branch-01', units)).toBeNull();
    expect(unitNameError('CCBR', 'branch-01', units)).toBeNull();
  });
});

describe('UnitsManager', () => {
  it('renames a unit by id', async () => {
    const onRename = vi.fn();
    render(<UnitsManager units={units} onRename={onRename} />);
    const input = screen.getByLabelText('ชื่อหน่วย branch-01');
    fireEvent.change(input, { target: { value: ' CTEX ' } });
    fireEvent.click(within(input.closest('form')!).getByRole('button', { name: 'บันทึก' }));
    await vi.waitFor(() => expect(onRename).toHaveBeenCalledWith('branch-01', 'CTEX'));
    expect(await screen.findByRole('status')).toBeTruthy();
  });

  it('blocks a duplicate or empty name and does not call onRename', () => {
    const onRename = vi.fn();
    render(<UnitsManager units={units} onRename={onRename} />);
    const input = screen.getByLabelText('ชื่อหน่วย branch-02');
    fireEvent.change(input, { target: { value: 'CTEV' } });
    expect(screen.getByRole('alert').textContent).toContain('มีหน่วยงานชื่อนี้อยู่แล้ว');
    const save = within(input.closest('form')!).getByRole('button', { name: 'บันทึก' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(input, { target: { value: '' } });
    expect(save.disabled).toBe(true);
    expect(onRename).not.toHaveBeenCalled();
  });

  it('save is disabled when nothing changed', () => {
    render(<UnitsManager units={units} onRename={() => {}} />);
    const form = screen.getByLabelText('ชื่อหน่วย registration').closest('form')!;
    expect((within(form).getByRole('button', { name: 'บันทึก' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
