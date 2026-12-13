import { submissionTime } from './story-clock';

describe('submissionTime', () => {
  it('runs on from 23:43, when the intro leaves him at the basement door', () => {
    expect(submissionTime(0)).toEqual({ time: '23:43', late: false });
    expect(submissionTime(14 * 60_000 + 59_000)).toEqual({ time: '23:57', late: false });
    expect(submissionTime(16 * 60_000 + 59_999)).toEqual({ time: '23:59', late: false });
  });

  it('lets him in at the very last second when he took past midnight', () => {
    expect(submissionTime(17 * 60_000)).toEqual({ time: '23:59:59', late: true });
    expect(submissionTime(3 * 3600_000)).toEqual({ time: '23:59:59', late: true });
  });
});
