// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminOverview } from '../AdminOverview';
import { AdminProject } from '../AdminProject';
import { AssignProject } from '../AssignProject';
import { InviteMember } from '../InviteMember';
import { formatDuration } from '../../format';
import { buildUnits } from '../../units';
import { log, project, step } from '../../logic/__tests__/fixtures';
import type { Step } from '../../model';

afterEach(cleanup);
const units = buildUnits();
const now = new Date('2027-01-05T03:00:00Z');
const steps = (done: number, total: number, pid: string): Step[] =>
  Array.from({ length: total }, (_, i) => step({ id: `${pid}-${i}`, projectId: pid, order: i + 1, status: i < done ? 'done' : 'not_started' }));

describe('formatDuration', () => {
  it.each([
    [93_600_000, '1 วัน 2 ชม.'],
    [2 * 86_400_000, '2 วัน'],
    [5 * 3_600_000, '5 ชม.'],
    [0, 'น้อยกว่า 1 ชม.'],
    [3_599_999, 'น้อยกว่า 1 ชม.'],
  ])('%i ms → %s', (ms, out) => expect(formatDuration(ms)).toBe(out));
});

describe('AdminOverview', () => {
  const p1 = project({ id: 'a', title: 'งาน A', unitId: 'registration', dueAt: new Date('2027-01-01T16:30:00Z') }); // late
  const p2 = project({ id: 'b', title: 'งาน B', unitId: 'branch-03', dueAt: new Date('2027-03-01T16:30:00Z') });
  const p3 = project({ id: 'c', title: 'งาน C', unitId: 'branch-03', dueAt: new Date('2027-03-01T16:30:00Z') });
  const by = { a: steps(1, 4, 'a'), b: steps(4, 4, 'b'), c: steps(2, 4, 'c') }; // 25, 100, 50
  const view = () => render(<AdminOverview projects={[p1, p2, p3]} stepsByProject={by} units={units} now={now} onOpen={() => {}} />);

  it('shows overall % as the average of project %, and counts per status', () => {
    view();
    expect(screen.getAllByRole('img', { name: 'ความคืบหน้า 58%' }).length).toBe(1); // (25+100+50)/3 = 58.33
    expect(screen.getByRole('status').textContent).toBe('ล่าช้า 1 · ตามแผน 1 · เสร็จแล้ว 1');
  });

  it('marks a late project with the text ล่าช้า', () => {
    view();
    const card = screen.getByText('งาน A').closest('button')!;
    expect(card.textContent).toContain('ล่าช้า');
  });

  it('filters by unit and recomputes the totals', () => {
    view();
    fireEvent.change(screen.getByLabelText('หน่วยงาน'), { target: { value: 'branch-03' } });
    expect(screen.queryByText('งาน A')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('ล่าช้า 0 · ตามแผน 1 · เสร็จแล้ว 1');
    expect(screen.getByRole('img', { name: 'ความคืบหน้า 75%' })).toBeTruthy();
  });

  it('copes with no projects', () => {
    render(<AdminOverview projects={[]} stepsByProject={{}} units={units} now={now} onOpen={() => {}} />);
    expect(screen.getByRole('img', { name: 'ความคืบหน้า 0%' })).toBeTruthy();
    expect(screen.getByText('ไม่มี project')).toBeTruthy();
  });
});

describe('AdminProject', () => {
  it('lists each step with status, working, waiting and total time', () => {
    const s1 = step({ id: 's1', title: 'ยื่นเอกสาร', order: 1, status: 'done' });
    const s2 = step({ id: 's2', title: 'รอผลตรวจ', order: 2, status: 'waiting_abroad' });
    const logs = {
      s1: [log('in_progress', '2026-12-20T03:00:00Z'), log('done', '2026-12-22T03:00:00Z', 'in_progress')]
        .map((l) => ({ ...l, stepId: 's1' })),
      s2: [log('in_progress', '2026-12-22T03:00:00Z'), log('waiting_abroad', '2026-12-23T03:00:00Z', 'in_progress')]
        .map((l) => ({ ...l, stepId: 's2' })),
    };
    render(<AdminProject project={project()} steps={[s2, s1]} logsByStep={logs} now={new Date('2026-12-30T03:00:00Z')} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getAllByRole('cell').map((c) => c.textContent)).toEqual(
      ['ยื่นเอกสาร', '✓ เสร็จแล้ว', '2 วัน', '–', '2 วัน']);
    expect(within(rows[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(
      ['รอผลตรวจ', '⏳ รอต่างประเทศ', '1 วัน', '7 วัน', '8 วัน']);
    expect(screen.getByRole('img', { name: 'ความคืบหน้า 50%' })).toBeTruthy();
  });
});

describe('AdminProject delete', () => {
  const view = (onDelete?: () => Promise<void>) =>
    render(<AdminProject project={project({ title: 'งานทดสอบ' })} steps={[]} logsByStep={{}} onDelete={onDelete} />);

  it('shows no delete button unless an onDelete handler is given', () => {
    view();
    expect(screen.queryByRole('button', { name: 'ลบโปรเจกต์' })).toBeNull();
  });

  it('asks for a second confirmation and deletes nothing on the first click', () => {
    const onDelete = vi.fn(async () => {});
    view(onDelete);
    fireEvent.click(screen.getByRole('button', { name: 'ลบโปรเจกต์' }));
    expect(screen.getByRole('alert').textContent).toContain('ย้อนกลับไม่ได้');
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('cancel closes the confirmation without deleting', () => {
    const onDelete = vi.fn(async () => {});
    view(onDelete);
    fireEvent.click(screen.getByRole('button', { name: 'ลบโปรเจกต์' }));
    fireEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('confirming calls onDelete exactly once', async () => {
    const onDelete = vi.fn(async () => {});
    view(onDelete);
    fireEvent.click(screen.getByRole('button', { name: 'ลบโปรเจกต์' }));
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยันลบ' }));
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยันลบ' })); // double tap while pending
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
  });

  it('shows an error and stays on the page when the delete fails', async () => {
    const onDelete = vi.fn(async () => { throw new Error('denied'); });
    view(onDelete);
    fireEvent.click(screen.getByRole('button', { name: 'ลบโปรเจกต์' }));
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยันลบ' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('ลบไม่สำเร็จ'));
  });
});

describe('AssignProject', () => {
  it('creates an assigned project for the chosen unit, created by the admin', () => {
    const onCreate = vi.fn();
    render(<AssignProject units={units} adminUid="adm1" onCreate={onCreate}
      now={() => new Date('2026-12-21T03:00:00Z')} makeId={() => 'p9'} />);
    fireEvent.change(screen.getByLabelText('ชื่องาน'), { target: { value: 'ขึ้นทะเบียนอาหารสุนัข' } });
    fireEvent.change(screen.getByLabelText('มอบหมายให้หน่วย'), { target: { value: 'registration' } });
    fireEvent.change(screen.getByLabelText('วันครบกำหนด'), { target: { value: '2027-02-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'มอบหมาย' }));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({
      id: 'p9', kind: 'assigned', unitId: 'registration', createdBy: 'adm1', title: 'ขึ้นทะเบียนอาหารสุนัข',
    }));
  });

  it('needs a unit before it can be created', () => {
    render(<AssignProject units={units} adminUid="adm1" onCreate={() => {}} />);
    fireEvent.change(screen.getByLabelText('ชื่องาน'), { target: { value: 'x' } });
    fireEvent.change(screen.getByLabelText('วันครบกำหนด'), { target: { value: '2027-02-10' } });
    expect((screen.getByRole('button', { name: 'มอบหมาย' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('InviteMember', () => {
  it('lowercases the email and invites exactly one unit as a member', () => {
    const onInvite = vi.fn();
    render(<InviteMember units={units} onInvite={onInvite} />);
    fireEvent.change(screen.getByLabelText('อีเมลสมาชิก'), { target: { value: ' Somchai@PetLoversCentre.com ' } });
    fireEvent.change(screen.getByLabelText(/หน่วยงาน/), { target: { value: 'branch-05' } });
    fireEvent.click(screen.getByRole('button', { name: 'ส่งคำเชิญ' }));
    expect(onInvite).toHaveBeenCalledWith({ emailLower: 'somchai@petloverscentre.com', unitId: 'branch-05', role: 'member' });
  });

  it('rejects a malformed email', () => {
    const onInvite = vi.fn();
    render(<InviteMember units={units} onInvite={onInvite} />);
    fireEvent.change(screen.getByLabelText('อีเมลสมาชิก'), { target: { value: 'not-an-email' } });
    fireEvent.change(screen.getByLabelText(/หน่วยงาน/), { target: { value: 'branch-05' } });
    expect(screen.getByRole('alert').textContent).toBe('อีเมลไม่ถูกต้อง');
    expect((screen.getByRole('button', { name: 'ส่งคำเชิญ' }) as HTMLButtonElement).disabled).toBe(true);
    expect(onInvite).not.toHaveBeenCalled();
  });
});
