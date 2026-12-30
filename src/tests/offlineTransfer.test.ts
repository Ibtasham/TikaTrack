import { describe, expect, it } from 'vitest';

import {
  decodeOfflineTransferCode,
  encodeOfflineTransferCode,
} from '../lib/offlineTransferCode';
import type { Profile } from '../types';

const SAMPLE: Profile = {
  id: 'child-bn-1',
  name: 'আয়েশা রহমান',
  dateOfBirth: '2025-10-12',
  gender: 'female',
  records: {},
  events: [
    {
      id: 'ev-1',
      profileId: 'child-bn-1',
      vaccineId: 'bcg',
      scheduleVersion: 'bd-epi-2025',
      seriesId: 'bcg-routine',
      doseNumber: 1,
      scheduledDoseId: 'bcg#1@0d',
      date: '2025-10-13',
      createdAt: '2025-10-13T08:00:00Z',
      centre: 'মিরপুর ক্লিনিক',
      provenance: 'manual',
    },
  ],
};

describe('offlineTransferCode', () => {
  it('round-trips Bangla names and dose events accurately with checksum', () => {
    const code = encodeOfflineTransferCode(SAMPLE);
    expect(code.startsWith('TTX1:')).toBe(true);

    const decoded = decodeOfflineTransferCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.profile.name).toBe('আয়েশা রহমান');
      expect(decoded.profile.dateOfBirth).toBe('2025-10-12');
      expect(decoded.profile.events).toHaveLength(1);
      expect(decoded.profile.events?.[0].centre).toBe('মিরপুর ক্লিনিক');
      expect(decoded.profile.events?.[0].provenance).toBe('import');
    }
  });

  it('rejects tampered checksums and invalid prefixes', () => {
    const code = encodeOfflineTransferCode(SAMPLE);
    const tampered = `${code.slice(0, -2)}ZZ`;
    expect(decodeOfflineTransferCode(tampered).ok).toBe(false);
    expect(decodeOfflineTransferCode('BAD:1234:abcd').ok).toBe(false);
  });
});
