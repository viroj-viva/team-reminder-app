// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ProjectDetail } from '../ProjectDetail';
import { MemberHome } from '../MemberHome';
import { NewMicroProject } from '../NewMicroProject';
import { StatusPicker } from '../../components/StatusPicker';
import { useMemorySteps, type StepWrite } from '../../data/steps';
import { project, step } from '../../logic/__tests__/fixtures';
import type { Step } from '../../model';

afterEach(cleanup);

const five = (doneCount: number): Step[] =>
  Array.from({ length: 5 }, (_, i) => step({ id: `s${i + 1}`, title: `ขั้นที่ ${i + 1}`, order: i + 1,
    status: i < doneCount ? 'done' : 'not_started' }));

function Harness({ initial, onWrite }: { initial: Step[]; onWrite?: (w: StepWrite) => void }) {
  const api = useMemorySteps({ projectId: 'p1', unitId: 'registration', uid: 'u1', initial, onWrite,
    now: () => new Date('2026-12-21T03:00:00Z') });
  return <ProjectDetail project={project()} api={api} now={new Date('2026-12-21T03:00:00Z')} />;
}

describe('ProjectDetail', () => {
  it('ticking a step changes the ring from 60% to 80%', () => {
    render(<Harness initial={five(3)} />);
    expect(screen.getByRole('img', { name: 'ความคืบหน้า 60%' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'ติ๊กเสร็จ ขั้นที่ 4' }));
    expect(screen.getByRole('img', { name: 'ความคืบหน้า 80%' })).toBeTruthy();
  });

  it('adds the pop class to the ticked row', () => {
    const { container } = render(<Harness initial={five(3)} />);
    fireEvent.click(screen.getByRole('button', { name: 'ติ๊กเสร็จ ขั้นที่ 4' }));
    expect(container.querySelectorAll('.step.pop').length).toBe(1);
  });

  it('one status change writes exactly one step update and one log entry', () => {
    const onWrite = vi.fn();
    render(<Harness initial={five(0)} onWrite={onWrite} />);
    fireEvent.click(screen.getByRole('button', { name: 'ติ๊กเสร็จ ขั้นที่ 1' }));
    expect(onWrite).toHaveBeenCalledTimes(1);
    const w = onWrite.mock.calls[0][0] as StepWrite;
    expect(w.step.status).toBe('done');
    expect(w.log).toMatchObject({ from: 'not_started', to: 'done', by: 'u1' });
  });

  it('choosing the status a step already has writes nothing', () => {
    const onWrite = vi.fn();
    render(<Harness initial={five(0)} onWrite={onWrite} />);
    fireEvent.click(screen.getByText('ขั้นที่ 1')); // open picker
    fireEvent.click(within(screen.getByRole('group', { name: 'สถานะขั้นตอน' })).getByRole('button', { name: /ยังไม่เริ่ม/ }));
    expect(onWrite).not.toHaveBeenCalled();
  });

  it('adds a new step at the end', () => {
    render(<Harness initial={five(0)} />);
    fireEvent.change(screen.getByLabelText('เพิ่มขั้นตอน'), { target: { value: 'รอผลตรวจ' } });
    fireEvent.click(screen.getByRole('button', { name: 'เพิ่ม' }));
    const items = within(screen.getByRole('list', { name: 'ขั้นตอน' })).getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[5].textContent).toContain('รอผลตรวจ');
  });
});

describe('StatusPicker', () => {
  it('shows the four Thai labels with a glyph (not colour alone)', () => {
    render(<StatusPicker value="not_started" followupDays={null} onChange={() => {}} />);
    for (const l of ['ยังไม่เริ่ม', 'กำลังทำ', 'รอต่างประเทศ', 'เสร็จแล้ว']) {
      expect(screen.getByRole('button', { name: new RegExp(l) })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: /เสร็จแล้ว/ }).textContent).toContain('✓');
  });

  it('waiting abroad asks "เตือนทุกกี่วัน", default 3, and saves the number', () => {
    const onChange = vi.fn();
    render(<StatusPicker value="in_progress" followupDays={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /รอต่างประเทศ/ }));
    const input = screen.getByLabelText('เตือนทุกกี่วัน') as HTMLInputElement;
    expect(input.value).toBe('3');
    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }));
    expect(onChange).toHaveBeenCalledWith('waiting_abroad', 7);
  });

  it.each([['0'], ['31'], ['2.5'], ['']])('rejects follow-up days %j', (v) => {
    const onChange = vi.fn();
    render(<StatusPicker value="in_progress" followupDays={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /รอต่างประเทศ/ }));
    fireEvent.change(screen.getByLabelText('เตือนทุกกี่วัน'), { target: { value: v } });
    expect((screen.getByRole('button', { name: 'บันทึก' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('1–30');
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([['1'], ['30']])('accepts follow-up days %s', (v) => {
    const onChange = vi.fn();
    render(<StatusPicker value="in_progress" followupDays={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /รอต่างประเทศ/ }));
    fireEvent.change(screen.getByLabelText('เตือนทุกกี่วัน'), { target: { value: v } });
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }));
    expect(onChange).toHaveBeenCalledWith('waiting_abroad', Number(v));
  });

  it('saving the step stores followupDays; leaving waiting resets it to null', async () => {
    const writes: StepWrite[] = [];
    render(<Harness initial={[step({ id: 's1', title: 'ส่งเอกสาร' })]} onWrite={(w) => writes.push(w)} />);
    fireEvent.click(screen.getByText('ส่งเอกสาร'));
    fireEvent.click(screen.getByRole('button', { name: /รอต่างประเทศ/ }));
    fireEvent.change(screen.getByLabelText('เตือนทุกกี่วัน'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }));
    expect(writes[0].step).toMatchObject({ status: 'waiting_abroad', followupDays: 5 });
    fireEvent.click(screen.getByRole('button', { name: /กำลังทำ/ }));
    expect(writes[1].step).toMatchObject({ status: 'in_progress', followupDays: null });
  });

  it('changing only the interval while waiting updates the step without a log', () => {
    const writes: StepWrite[] = [];
    render(<Harness initial={[step({ id: 's1', title: 'ส่งเอกสาร', status: 'waiting_abroad', followupDays: 3 })]}
      onWrite={(w) => writes.push(w)} />);
    fireEvent.click(screen.getByText('ส่งเอกสาร'));
    fireEvent.change(screen.getByLabelText('เตือนทุกกี่วัน'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'บันทึก' }));
    expect(writes).toHaveLength(1);
    expect(writes[0].log).toBeNull();
    expect(writes[0].step.followupDays).toBe(10);
  });
});

describe('MemberHome', () => {
  it('lists late projects first and marks them with text', () => {
    const now = new Date('2027-01-05T03:00:00Z');
    const late = project({ id: 'a', title: 'งานเลยกำหนด', dueAt: new Date('2027-01-01T16:30:00Z') });
    const ok = project({ id: 'b', title: 'งานปกติ', dueAt: new Date('2027-02-01T16:30:00Z') });
    render(<MemberHome projects={[ok, late]} now={now}
      stepsByProject={{ a: five(1), b: five(2) }} onOpen={() => {}} onNewMicro={() => {}} />);
    const cards = screen.getAllByRole('button').filter((b) => b.className.includes('card'));
    expect(cards[0].textContent).toContain('งานเลยกำหนด');
    expect(cards[0].textContent).toContain('ล่าช้า');
    expect(cards[1].textContent).toContain('ตามแผน');
  });
});

describe('NewMicroProject', () => {
  it('creates a micro project in the member\'s own unit', () => {
    const onCreate = vi.fn();
    render(<NewMicroProject unitId="branch-05" uid="u9" onCreate={onCreate}
      now={() => new Date('2026-12-21T03:00:00Z')} makeId={() => 'm1'} />);
    fireEvent.change(screen.getByLabelText('ชื่องาน'), { target: { value: 'นับสต็อกท้ายเดือน' } });
    fireEvent.change(screen.getByLabelText('วันครบกำหนด'), { target: { value: '2026-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'สร้าง' }));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({
      id: 'm1', kind: 'micro', unitId: 'branch-05', createdBy: 'u9', title: 'นับสต็อกท้ายเดือน',
      dueAt: new Date('2026-12-31T16:59:59Z'),
    }));
  });

  it('does not create without a title and a due date', () => {
    const onCreate = vi.fn();
    render(<NewMicroProject unitId="branch-05" uid="u9" onCreate={onCreate} />);
    expect((screen.getByRole('button', { name: 'สร้าง' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
