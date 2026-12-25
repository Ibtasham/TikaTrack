import type { Profile } from '../types';
import { addDays, startOfToday, toISODate } from './format';
import { createId } from './id';
import { createProfile, recordDose } from './profileStore';

/**
 * Generates a realistic 2-member Bangladesh sample family for instant offline
 * evaluation (Countdown, Clinic Visit Planner, WHO Growth, Digital Passport,
 * and Analytics) without forcing first-time users to enter birth dates manually.
 */
export function createSampleBangladeshFamily(referenceDate: Date = startOfToday()): Profile[] {
  const infantDob = toISODate(addDays(referenceDate, -105)); // ~15 weeks old
  const motherDob = toISODate(addDays(referenceDate, -(29 * 365 + 40))); // ~29 years old

  const infantCreated = createProfile({
    name: 'Ayaan Rahman',
    dateOfBirth: infantDob,
    relationship: 'child',
    gender: 'male',
  });
  const motherCreated = createProfile({
    name: 'Nusrat Rahman',
    dateOfBirth: motherDob,
    relationship: 'self',
    gender: 'female',
  });

  if (!infantCreated.profile || !motherCreated.profile) return [];

  const sixWeekDate = toISODate(addDays(referenceDate, -63));
  const birthGrowthDate = infantDob;
  const sixWeekGrowthDate = sixWeekDate;

  let list: Profile[] = [infantCreated.profile, motherCreated.profile];

  // Record Ayaan's Birth + 6-Week EPI doses (leaving 10w & 14w ready to review/log)
  const infantId = infantCreated.profile.id;
  list = recordDose(list, infantId, 'bcg', {
    date: infantDob,
    doseNumber: 1,
    centre: 'Dhaka Medical College EPI Centre',
  });
  list = recordDose(list, infantId, 'opv', {
    date: infantDob,
    doseNumber: 1,
    centre: 'Dhaka Medical College EPI Centre',
  });
  list = recordDose(list, infantId, 'pentavalent', {
    date: sixWeekDate,
    doseNumber: 1,
    centre: 'Mirpur-10 Urban Primary Health Care Centre',
  });
  list = recordDose(list, infantId, 'pcv', {
    date: sixWeekDate,
    doseNumber: 1,
    centre: 'Mirpur-10 Urban Primary Health Care Centre',
  });
  list = recordDose(list, infantId, 'opv', {
    date: sixWeekDate,
    doseNumber: 2,
    centre: 'Mirpur-10 Urban Primary Health Care Centre',
  });
  list = recordDose(list, infantId, 'ipv', {
    date: sixWeekDate,
    doseNumber: 1,
    centre: 'Mirpur-10 Urban Primary Health Care Centre',
  });

  // Add realistic WHO growth checkups for Ayaan
  list = list.map((member) =>
    member.id === infantId
      ? {
          ...member,
          growth: [
            {
              id: createId('growth'),
              date: birthGrowthDate,
              weightKg: 3.2,
              heightCm: 49.8,
              notes: 'Newborn birth checkup',
              createdAt: new Date().toISOString(),
            },
            {
              id: createId('growth'),
              date: sixWeekGrowthDate,
              weightKg: 4.9,
              heightCm: 56.4,
              notes: '6-week EPI visit checkup',
              createdAt: new Date().toISOString(),
            },
          ],
        }
      : member,
  );

  // Record maternal/adult reference doses for Nusrat
  const motherId = motherCreated.profile.id;
  const adultDate = toISODate(addDays(referenceDate, -420));
  list = recordDose(list, motherId, 'tetanus', {
    date: adultDate,
    doseNumber: 1,
    centre: 'icddr,b Mohakhali Vaccination Centre',
  });
  list = recordDose(list, motherId, 'hepatitisB', {
    date: adultDate,
    doseNumber: 1,
    centre: 'icddr,b Mohakhali Vaccination Centre',
  });

  return list;
}
