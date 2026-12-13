import { FOLDER_IN_MILLIS, officeFrame, STAMP_AT, STAMP_FROM, STAMP_UP_FROM, STAMP_UP_MILLIS } from './office-scene';

describe('office scene', () => {
  it('slides the project into the tray, then stays put', () => {
    const start = officeFrame(0, 0, '23:57').folderY;
    const landed = officeFrame(FOLDER_IN_MILLIS, 0, '23:57').folderY;
    expect(start).not.toBe(landed);
    expect(officeFrame(FOLDER_IN_MILLIS * 3, 0, '23:57').folderY).toBe(landed);
  });

  it('brings the stamp down, stamps RECEIVED as it lands, and lifts it away', () => {
    expect(officeFrame(STAMP_FROM - 1, 0, '23:57').stampY).toBeNull();
    expect(officeFrame(STAMP_AT - 1, 0, '23:57').stamped).toBe(false);

    const down = officeFrame(STAMP_AT, 0, '23:57');
    expect(down.stamped).toBe(true);
    expect(down.stampY).not.toBeNull();
    expect(officeFrame(STAMP_FROM, 0, '23:57').stampY!).toBeLessThan(down.stampY!);

    const gone = officeFrame(STAMP_UP_FROM + STAMP_UP_MILLIS, 0, '23:57');
    expect(gone.stampY).toBeNull();
    expect(gone.stamped).toBe(true);
    expect(gone.time).toBe('23:57');
  });
});
