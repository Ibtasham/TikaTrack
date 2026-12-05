import { getVaccineClinicalProfile } from '../../data/vaccineClinicalDetails';
import { allVaccines } from '../../data/vaccines';
import type { LocalizedText } from '../../data/evidence/types';

export type ColdChainPartId =
  | 'carrier'
  | 'icepacks'
  | 'probe'
  | 'tray'
  | 'vial-bcg'
  | 'vial-opv'
  | 'vial-penta'
  | 'vial-pcv'
  | 'vial-fipv'
  | 'vial-mr'
  | 'vial-tcv';

export type ThermalMode = 'nominal' | 'heat' | 'freeze';
export type CameraPresetId = 'overview' | 'vials' | 'telemetry';
export type ClinicalPartStatus = 'safe' | 'warning' | 'discard' | 'shake-test';

export interface WebGLProbeResult {
  supported: boolean;
  isSoftwareGl: boolean;
}

export function detectWebGLSupport(): WebGLProbeResult {
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: false };
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render/i.test(
        rendererName,
      );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

export interface ColdChainPartSpec {
  id: ColdChainPartId;
  vaccineId?: string;
  vvmType?: 'VVM-2' | 'VVM-14' | 'VVM-30';
  freezeSensitive?: boolean;
  lightSensitive?: boolean;
  reconstitutionLimitHours?: number;
  mdvpDays?: number;
  title: LocalizedText;
  role: LocalizedText;
  spec: LocalizedText;
  nominalRange: string;
  routeText?: LocalizedText;
  doseVolumeText?: LocalizedText;
  dosingProtocolText?: LocalizedText;
  coldChainMonograph?: LocalizedText;
}

export interface ThermalStatusEvaluation {
  status: ClinicalPartStatus;
  headline: LocalizedText;
  guidance: LocalizedText;
}

export interface ColdChainLabStandard {
  id: string;
  metric: string;
  title: LocalizedText;
  rule: LocalizedText;
}

function clinicalFieldsFor(vaccineId: string) {
  const vaccine = allVaccines.find((v) => v.id === vaccineId);
  if (!vaccine) return undefined;
  const clinical = getVaccineClinicalProfile(vaccine);
  return {
    vaccine,
    clinical,
  };
}

function buildVaccinePart(config: {
  id: ColdChainPartId;
  vaccineId: string;
  vvmType: 'VVM-2' | 'VVM-14' | 'VVM-30';
  freezeSensitive: boolean;
  lightSensitive?: boolean;
  reconstitutionLimitHours?: number;
  mdvpDays?: number;
  title: LocalizedText;
  role: LocalizedText;
  spec: LocalizedText;
  nominalRange: string;
}): ColdChainPartSpec {
  const matched = clinicalFieldsFor(config.vaccineId);
  return {
    ...config,
    routeText: matched?.clinical.route,
    doseVolumeText: matched?.clinical.doseVolume,
    dosingProtocolText: matched?.clinical.dosingProtocol,
    coldChainMonograph: matched?.clinical.coldChain,
  };
}

export const COLD_CHAIN_PARTS: Record<ColdChainPartId, ColdChainPartSpec> = {
  carrier: {
    id: 'carrier',
    title: {
      en: 'WHO PQS E004 Insulated Vaccine Carrier',
      bn: 'WHO PQS E004 ইনসুলেটেড ভ্যাকসিন ক্যারিয়ার',
    },
    role: {
      en: 'High-density CFC-free polyurethane foam walls maintain +2°C to +8°C for 36–48 hours during outreach EPI clinics without grid power.',
      bn: 'উচ্চ-ঘনত্বের পলিউরেথেন ফোম প্রাচীর বিদ্যুৎ ছাড়াই আউটরিচ ইপিআই সেশনে ৩৬–৪৮ ঘণ্টা +২°সে থেকে +৮°সে তাপমাত্রা ধরে রাখে।',
    },
    spec: {
      en: '40mm PU insulation · airtight EPDM lid gasket · keep shaded indoors',
      bn: '৪০ মিমি পিইউ ইনসুলেশন · বায়ুরোধী ইপিডিএম গ্যাস্কেট · সরাসরি রোদ থেকে দূরে রাখুন',
    },
    nominalRange: '+2.0°C – +8.0°C',
  },
  icepacks: {
    id: 'icepacks',
    title: {
      en: 'Conditioned 0°C Ice-Pack Array (4×)',
      bn: 'কন্ডিশন্ড ০°সে আইস-প্যাক অ্যারে (৪টি)',
    },
    role: {
      en: 'Frozen packs MUST be conditioned at room temperature until liquid water sloshes inside (0°C) before packing—preventing freeze-shock to Pentavalent, PCV, fIPV, and TCV.',
      bn: 'ক্যারিয়ারে ভরার আগে বরফের প্যাক কক্ষ তাপমাত্রায় রেখে ভেতরে পানি নড়া (০°সে কন্ডিশনিং) নিশ্চিত করতে হয়—যাতে পেন্টা, পিসিভি, এফআইপিভি ও টিসিভি জমে নষ্ট না হয়।',
    },
    spec: {
      en: '4× 0.4L HDPE coolant packs · condition until ice core moves freely',
      bn: '৪× ০.৪ লিটার এইচডিপিই প্যাক · ভেতরের বরফ নড়াচড়া করা পর্যন্ত কন্ডিশন করুন',
    },
    nominalRange: '0.0°C conditioned',
  },
  probe: {
    id: 'probe',
    title: {
      en: 'WHO PQS E006 30-Day Telemetry Probe',
      bn: 'WHO PQS E006 ৩০-দিন টেলিমেট্রি প্রোব',
    },
    role: {
      en: 'Samples chamber temperature every 5 minutes with a 30-day min/max log, triggering immediate visual alarms above +8.0°C or below −0.5°C.',
      bn: 'প্রতি ৫ মিনিটে তাপমাত্রা পরিমাপ করে ৩০ দিনের মিনিমাম/ম্যাক্সিমাম তথ্য রাখে এবং +৮.০°সে-এর উপরে বা −০.৫°সে-এর নিচে গেলে সতর্কতা দেখায়।',
    },
    spec: {
      en: '±0.2°C thermistor · continuous alarm < −0.5°C / > +8.0°C',
      bn: '±০.২°সে থার্মিস্টর · সতর্ক সীমা < −০.৫°সে বা > +৮.০°সে',
    },
    nominalRange: 'Alarm < −0.5°C / > +8.0°C',
  },
  tray: {
    id: 'tray',
    title: {
      en: 'Foam Pad & Perforated Vial Divider Tray',
      bn: 'ফোম প্যাড ও ভায়াল ডিভাইডার ট্রে',
    },
    role: {
      en: 'Isolates freeze-sensitive glass vials from ice-pack walls while the top slit foam pad chills opened reconstituted BCG and MR vials safely during sessions.',
      bn: 'ফ্রিজ-সংবেদনশীল ভায়ালকে সরাসরি বরফ-স্পর্শ থেকে আলাদা রাখে এবং উপরের ফোম প্যাড খোলা বিসিজি ও এমআর ভায়াল নিরাপদ ও ঠান্ডা রাখে।',
    },
    spec: {
      en: 'Perforated tray + aseptic foam pad · never submerge vial necks in meltwater',
      bn: 'ছিদ্রযুক্ত ট্রে ও ফোম প্যাড · বরফ গলা পানিতে ভায়ালের মুখ ডোবাবেন না',
    },
    nominalRange: 'Zero freeze contact',
  },
  'vial-bcg': buildVaccinePart({
    id: 'vial-bcg',
    vaccineId: 'bcg',
    vvmType: 'VVM-30',
    freezeSensitive: false,
    lightSensitive: true,
    reconstitutionLimitHours: 6,
    title: {
      en: 'BCG Lyophilized Vial (At Birth)',
      bn: 'বিসিজি ফ্রিজ-ড্রাইড ভায়াল (জন্মের সময়)',
    },
    role: {
      en: 'Live-attenuated freeze-dried TB vaccine (0.05 mL ID left deltoid). Keep shielded from UV sunlight and discard 6 hours after reconstitution.',
      bn: 'জন্মের পরপরই বাম বাহুতে ০.০৫ মি.লি. চামড়ার ভেতরে (ID) প্রদেয়। সূর্যালোক থেকে দূরে রাখুন এবং গুলানোর ৬ ঘণ্টা পর অবশিষ্ট ভায়াল বাতিল করুন।',
    },
    spec: {
      en: 'WHO VVM-30 · UV-sensitive · Discard 6h post-reconstitution',
      bn: 'WHO VVM-30 · আলো-সংবেদনশীল · গুলানোর ৬ ঘণ্টা পর বাতিলযোগ্য',
    },
    nominalRange: '+2.0°C – +8.0°C',
  }),
  'vial-opv': buildVaccinePart({
    id: 'vial-opv',
    vaccineId: 'opv',
    vvmType: 'VVM-2',
    freezeSensitive: false,
    mdvpDays: 28,
    title: {
      en: 'bOPV 1&3 Oral Vial (Birth, 6, 10, 14w)',
      bn: 'বাইভ্যালেন্ট ওপিভি ভায়াল (জন্ম, ৬, ১০, ১৪ সপ্তাহ)',
    },
    role: {
      en: 'Most heat-sensitive EPI antigen (VVM-2). Stored at −20°C in central stores and +2°C to +8°C at clinics; opened vials usable up to 28 days under WHO MDVP.',
      bn: 'সবচেয়ে তাপ-সংবেদনশীল ইপিআই টিকা (VVM-2)। কেন্দ্রীয় ভাণ্ডারে −২০°সে ও কেন্দ্রে +২°সে–+৮°সে-এ সংরক্ষিত হয়; MDVP মেনে খোলা ভায়াল ২৮ দিন ব্যবহার্য।',
    },
    spec: {
      en: 'WHO VVM-2 (highest heat sensitivity) · 2 oral drops · MDVP 28d',
      bn: 'WHO VVM-2 (সর্বোচ্চ তাপ-সংবেদনশীল) · মুখে ২ ফোঁটা · MDVP ২৮ দিন',
    },
    nominalRange: '−20°C store / +2°C–+8°C clinic',
  }),
  'vial-penta': buildVaccinePart({
    id: 'vial-penta',
    vaccineId: 'pentavalent',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    mdvpDays: 28,
    title: {
      en: 'Pentavalent DTP-HepB-Hib (6, 10, 14w)',
      bn: 'পেন্টাভ্যালেন্ট ডিটিপি-হেপবি-হিব (৬, ১০, ১৪ সপ্তাহ)',
    },
    role: {
      en: 'Strictly freeze-sensitive aluminum-adjuvant suspension (0.5 mL IM). Never freeze—if exposed below −0.5°C, run the WHO Shake Test before discarding.',
      bn: 'অত্যন্ত ফ্রিজ-সংবেদনশীল অ্যালুমিনিয়াম অ্যাডজুভেন্ট টিকা (০.৫ মি.লি. IM)। কখনোই জমাবেন না—−০.৫°সে-এর নিচে গেলে WHO শেক টেস্ট করুন।',
    },
    spec: {
      en: 'WHO VVM-30 · NEVER freeze (Shake Test) · MDVP 28d',
      bn: 'WHO VVM-30 · কখনোই জমাবেন না (শেক টেস্ট) · MDVP ২৮ দিন',
    },
    nominalRange: 'STRICT +2°C – +8°C',
  }),
  'vial-pcv': buildVaccinePart({
    id: 'vial-pcv',
    vaccineId: 'pcv',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    title: {
      en: 'PCV-10 Pneumococcal Vial (6, 10, 14w)',
      bn: 'পিসিভি-১০ নিউমোকক্কাল ভায়াল (৬, ১০, ১৪ সপ্তাহ)',
    },
    role: {
      en: '10-valent conjugate vaccine (0.5 mL IM opposite thigh from Penta). Strictly freeze-sensitive; inspect suspension uniformity and keep unfrozen.',
      bn: 'পেন্টাভ্যালেন্টের বিপরীত উরুতে ০.৫ মি.লি. IM। জমে গেলে কার্যকারিতা নষ্ট হয়—কখনোই ফ্রিজ করবেন না।',
    },
    spec: {
      en: 'WHO VVM-30 · NEVER freeze · Shake Test if freeze-suspected',
      bn: 'WHO VVM-30 · কখনোই জমাবেন না · সন্দেহ হলে শেক টেস্ট',
    },
    nominalRange: 'STRICT +2°C – +8°C',
  }),
  'vial-fipv': buildVaccinePart({
    id: 'vial-fipv',
    vaccineId: 'fipv',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    mdvpDays: 28,
    title: {
      en: 'fIPV Fractional Vial (6 & 14 Weeks)',
      bn: 'এফআইপিভি ফ্র্যাকশনাল ভায়াল (৬ ও ১৪ সপ্তাহ)',
    },
    role: {
      en: 'Inactivated trivalent polio vaccine given as 0.1 mL intradermal bleb (right upper arm). Strictly freeze-sensitive; open vials follow 28-day MDVP.',
      bn: 'ডান বাহুতে ০.১ মি.লি. চামড়ার ভেতরে (ID) প্রদেয় নিষ্ক্রিয় পোলিও টিকা। ফ্রিজ-সংবেদনশীল; খোলা ভায়াল MDVP অনুযায়ী ২৮ দিন ব্যবহার্য।',
    },
    spec: {
      en: '0.1 mL ID bleb · NEVER freeze · MDVP 28d',
      bn: '০.১ মি.লি. চামড়ার ভেতরে · ফ্রিজ করবেন না · MDVP ২৮ দিন',
    },
    nominalRange: 'STRICT +2°C – +8°C',
  }),
  'vial-mr': buildVaccinePart({
    id: 'vial-mr',
    vaccineId: 'mr',
    vvmType: 'VVM-14',
    freezeSensitive: false,
    lightSensitive: true,
    reconstitutionLimitHours: 6,
    title: {
      en: 'Measles-Rubella MR Vial (9 & 15 Months)',
      bn: 'হাম-রুবেলা এমআর ভায়াল (৯ ও ১৫ মাস)',
    },
    role: {
      en: 'Live-attenuated 0.5 mL SC vaccine. Chill sterile diluent to +2°C–+8°C before reconstitution to avoid thermal shock, shield from light, discard at 6 hours.',
      bn: '৯ ও ১৫ মাসে ০.৫ মি.লি. SC। তাপ-শক এড়াতে মেশানোর আগে ডাইলুয়েন্ট +২°সে–+৮°সে-এ ঠান্ডা করুন, আলো থেকে বাঁচান এবং ৬ ঘণ্টায় বাতিল করুন।',
    },
    spec: {
      en: 'WHO VVM-14 · Chill diluent +2°C–+8°C · Discard 6h post-mixing',
      bn: 'WHO VVM-14 · ডাইলুয়েন্ট ঠান্ডা রাখুন · গুলানোর ৬ ঘণ্টা পর বাতিল',
    },
    nominalRange: '+2.0°C – +8.0°C',
  }),
  'vial-tcv': buildVaccinePart({
    id: 'vial-tcv',
    vaccineId: 'tcv',
    vvmType: 'VVM-30',
    freezeSensitive: true,
    lightSensitive: true,
    title: {
      en: 'TCV Typhoid Conjugate Vial (15 Months)',
      bn: 'টিসিভি টাইফয়েড কনজুগেট ভায়াল (১৫ মাস)',
    },
    role: {
      en: 'Added to Bangladesh routine EPI at 15 months alongside MR-2 (different limb, 0.5 mL IM). Strictly +2°C to +8°C, never freeze, protect from light.',
      bn: '১৫ মাস বয়সে MR-2-এর সাথে ভিন্ন অঙ্গে ০.৫ মি.লি. IM। +২°সে থেকে +৮°সে-এ রাখুন—কখনোই জমাবেন না ও আলো থেকে দূরে রাখুন।',
    },
    spec: {
      en: 'WHO VVM-30 · NEVER freeze · Light-protected',
      bn: 'WHO VVM-30 · ফ্রিজ করবেন না · আলো থেকে সুরক্ষিত',
    },
    nominalRange: 'STRICT +2°C – +8°C',
  }),
};

export const LAB_STANDARDS: ColdChainLabStandard[] = [
  {
    id: 'std-window',
    metric: '+2°C – +8°C',
    title: { en: 'Clinic & Carrier Core Range', bn: 'ক্লিনিক ও ক্যারিয়ারের মূল তাপমাত্রা' },
    rule: {
      en: 'All routine EPI vaccines at clinic level stay between +2.0°C and +8.0°C verified twice daily and via 30-day logger.',
      bn: 'ক্লিনিক ও আউটরিচ পর্যায়ে সব ইপিআই টিকা +২.০°সে থেকে +৮.০°সে-এর মধ্যে রাখতে হয়।',
    },
  },
  {
    id: 'std-conditioning',
    metric: '0.0°C Slosh',
    title: { en: 'Ice-Pack Conditioning', bn: 'আইস-প্যাক কন্ডিশনিং' },
    rule: {
      en: 'Never pack rock-hard −20°C ice packs directly beside vials; condition until water sloshes inside before closing carrier.',
      bn: '−২০°সে শক্ত বরফ সরাসরি ভায়ালের পাশে রাখবেন না; ভেতরে পানি নড়া পর্যন্ত কন্ডিশন করুন।',
    },
  },
  {
    id: 'std-shake',
    metric: '< −0.5°C',
    title: { en: 'WHO Shake Test Rule', bn: 'WHO শেক টেস্ট নিয়ম' },
    rule: {
      en: 'Pentavalent, PCV-10, fIPV, TCV, and TT/Td freeze irreversibly below −0.5°C—perform Shake Test vs control vial before use.',
      bn: 'পেন্টা, পিসিভি, এফআইপিভি, টিসিভি ও টিটি −০.৫°সে-এর নিচে জমে নষ্ট হয়—সন্দেহ হলে শেক টেস্ট করুন।',
    },
  },
  {
    id: 'std-reconstitution',
    metric: '6 Hours',
    title: { en: 'Reconstituted Vial Cutoff', bn: 'গুলানো ভায়ালের ৬-ঘণ্টা সীমা' },
    rule: {
      en: 'Reconstituted BCG and MR vials lose potency and risk contamination—discard strictly within 6 hours or at end of session.',
      bn: 'গুলানো বিসিজি ও এমআর ভায়াল সর্বোচ্চ ৬ ঘণ্টা বা সেশন শেষ পর্যন্ত ব্যবহার্য—এরপর বাতিল করতে হয়।',
    },
  },
  {
    id: 'std-mdvp',
    metric: '28 Days',
    title: { en: 'WHO Multi-Dose Vial Policy', bn: 'WHO মাল্টি-ডোজ ভায়াল নীতি' },
    rule: {
      en: 'Liquid OPV, Pentavalent, fIPV, and TT/Td opened vials may be kept up to 28 days only if sterile, uncontaminated, cold-chain intact, and VVM OK.',
      bn: 'খোলা তরল ওপিভি, পেন্টা, এফআইপিভি ও টিটি জীবাণুমুক্ত, +২°সে–+৮°সে এবং VVM ঠিক থাকলে ২৮ দিন ব্যবহার্য।',
    },
  },
];

export const ROUTINE_VIAL_PART_IDS: ColdChainPartId[] = [
  'vial-bcg',
  'vial-opv',
  'vial-penta',
  'vial-pcv',
  'vial-fipv',
  'vial-mr',
  'vial-tcv',
];

export const THERMAL_MODES: Record<
  ThermalMode,
  {
    tempLabel: string;
    lcdCode: string;
    lcdSub: string;
    statusEn: string;
    statusBn: string;
  }
> = {
  nominal: {
    tempLabel: '+4.2°C',
    lcdCode: 'WHO PQS · SAFE',
    lcdSub: 'MIN +3.4°C  ·  MAX +5.1°C',
    statusEn: 'NOMINAL · +2°C TO +8°C',
    statusBn: 'স্বাভাবিক · +২°সে থেকে +৮°সে',
  },
  heat: {
    tempLabel: '+11.6°C',
    lcdCode: 'HEAT ALERT · > +8°C',
    lcdSub: 'CHECK OPV VVM-2 & ICE',
    statusEn: 'HEAT EXCURSION · > +8.0°C',
    statusBn: 'অতিরিক্ত তাপ সতর্কতা · > +৮.০°সে',
  },
  freeze: {
    tempLabel: '-2.4°C',
    lcdCode: 'FREEZE · < -0.5°C',
    lcdSub: 'RUN WHO SHAKE TEST!',
    statusEn: 'FREEZE ALARM · < −0.5°C',
    statusBn: 'ফ্রিজ সতর্কতা · < −০.৫°সে',
  },
};

export function evaluatePartThermalStatus(
  partId: ColdChainPartId,
  mode: ThermalMode,
): ThermalStatusEvaluation {
  const part = COLD_CHAIN_PARTS[partId];

  if (mode === 'nominal') {
    if (part.reconstitutionLimitHours) {
      return {
        status: 'safe',
        headline: {
          en: `${part.vvmType ?? 'Cold Chain'} OK · 6h reconstituted limit`,
          bn: `${part.vvmType ?? 'কোল্ড-চেইন'} ঠিক আছে · গুলানোর ৬ ঘণ্টা সীমা`,
        },
        guidance: {
          en: 'Chamber at +4.2°C. Keep reconstituted vial in the chilled foam pad away from sunlight and discard 6h after mixing.',
          bn: '+৪.২°সে স্বাভাবিক আছে। গুলানো ভায়াল রোদ থেকে দূরে ফোম প্যাডে রাখুন ও ৬ ঘণ্টা পর বাতিল করুন।',
        },
      };
    }
    if (part.mdvpDays) {
      return {
        status: 'safe',
        headline: {
          en: `${part.vvmType ?? 'Cold Chain'} OK · MDVP 28-day eligible`,
          bn: `${part.vvmType ?? 'কোল্ড-চেইন'} ঠিক আছে · MDVP ২৮ দিন ব্যবহার্য`,
        },
        guidance: {
          en: 'VVM inner square stays lighter than outer ring; opened vial may be retained up to 28 days if sterile and within +2°C–+8°C.',
          bn: 'ভিভিএম-এর ভেতরের বর্গক্ষেত্র বাইরের বৃত্তের চেয়ে হালকা; জীবাণুমুক্ত থাকলে খোলা ভায়াল ২৮ দিন ব্যবহারযোগ্য।',
        },
      };
    }
    return {
      status: 'safe',
      headline: {
        en: 'Nominal +4.2°C · Protocol Compliant',
        bn: 'স্বাভাবিক +৪.২°সে · প্রোটোকল সুরক্ষিত',
      },
      guidance: {
        en: 'Operating cleanly inside the WHO +2°C to +8°C cold-chain target window.',
        bn: 'WHO নির্ধারিত +২°সে থেকে +৮°সে তাপমাত্রার ভেতরে নিরাপদে পরিচালিত হচ্ছে।',
      },
    };
  }

  if (mode === 'heat') {
    if (partId === 'vial-opv') {
      return {
        status: 'discard',
        headline: {
          en: 'VVM-2 EXCEEDED · Discard OPV immediately',
          bn: 'VVM-2 অতিক্রান্ত · ওপিভি অবিলম্বে বাতিল করুন',
        },
        guidance: {
          en: 'OPV carries WHO VVM-2 (least heat-stable). At +11.6°C the inner square matches/darkens past the purple circle—quarantine and discard.',
          bn: 'ওপিভি-তে VVM-2 থাকে যা সবচেয়ে দ্রুত তাপে নষ্ট হয়। +১১.৬°সে-এ ভেতরের বর্গক্ষেত্র গাঢ় হয়ে গেছে—এই ভায়াল ব্যবহার করবেন না।',
        },
      };
    }
    if (partId === 'vial-mr') {
      return {
        status: 'warning',
        headline: {
          en: 'VVM-14 Darkening · High Heat Stress',
          bn: 'VVM-14 গাঢ় হচ্ছে · অতিরিক্ত তাপ-চাপ',
        },
        guidance: {
          en: 'Re-ice carrier immediately. Check MR VVM inner square carefully and ensure diluent is re-chilled to +2°C–+8°C before mixing.',
          bn: 'দ্রুত নতুন কন্ডিশন্ড আইস-প্যাক দিন। এমআর-এর ভিভিএম ও ডাইলুয়েন্টের তাপমাত্রা (+২°সে–+৮°সে) পরীক্ষা করুন।',
        },
      };
    }
    if (part.vaccineId) {
      return {
        status: 'warning',
        headline: {
          en: `${part.vvmType ?? 'VVM'} Heat Alert · Prioritise First Use`,
          bn: `${part.vvmType ?? 'ভিভিএম'} তাপ সতর্কতা · আগে ব্যবহারযোগ্যতা যাচাই করুন`,
        },
        guidance: {
          en: 'Chamber exceeded +8.0°C. Replace thawed packs with conditioned 0°C ice packs and confirm inner VVM square remains lighter than outer ring.',
          bn: 'তাপমাত্রা +৮.০°সে ছাড়িয়েছে। গলে যাওয়া প্যাক বদলে নতুন ০°সে কন্ডিশন্ড প্যাক বসান এবং ভিভিএম যাচাই করুন।',
        },
      };
    }
    return {
      status: 'warning',
      headline: {
        en: 'Heat Excursion (+11.6°C) · Action Required',
        bn: 'তাপ সতর্কতা (+১১.৬°সে) · দ্রুত ব্যবস্থা নিন',
      },
      guidance: {
        en: 'Ice packs have exhausted latent capacity or lid seal was left open. Re-pack with conditioned ice packs and inspect all VVM stages.',
        bn: 'আইস-প্যাকের শীতলতা কমে গেছে বা ঢাকনা খোলা ছিল। নতুন কন্ডিশন্ড আইস-প্যাক বসিয়ে সব ভায়ালের ভিভিএম পরীক্ষা করুন।',
      },
    };
  }

  // mode === 'freeze'
  if (part.freezeSensitive) {
    return {
      status: 'shake-test',
      headline: {
        en: 'FREEZE RISK · Perform WHO Shake Test',
        bn: 'ফ্রিজ ঝুঁকি · WHO শেক টেস্ট আবশ্যক',
      },
      guidance: {
        en: 'Temperature dropped to −2.4°C! Adjuvant particles in freeze-sensitive vaccines clump and settle rapidly. Compare in WHO Shake Test against a control—discard if sediment falls faster.',
        bn: 'তাপমাত্রা −২.৪°সে-এ নেমেছে! ফ্রিজ-সংবেদনশীল টিকার অ্যাডজুভেন্ট কণা জমে দলা পাকিয়ে যায়। কন্ট্রোল ভায়ালের সাথে শেক টেস্ট করে দ্রুত তলানি জমলে বাতিল করুন।',
      },
    };
  }
  if (partId === 'vial-opv' || partId === 'vial-bcg') {
    return {
      status: 'safe',
      headline: {
        en: 'Sub-Zero Tolerant (Powder / bOPV)',
        bn: 'শূন্যের নিচে সহনশীল (ফ্রিজ-ড্রাইড / ওপিভি)',
      },
      guidance: {
        en:
          partId === 'vial-opv'
            ? 'Unopened OPV tolerates −20°C central storage safely. Inspect for cracked glass or frozen dropper before thawing to +2°C–+8°C.'
            : 'Lyophilized BCG powder tolerates freezing, though its sterile glass diluent ampoule must NOT freeze (risk of cracking).',
        bn:
          partId === 'vial-opv'
            ? 'খোলা না হওয়া ওপিভি −২০°সে-এ নিরাপদ; তবে গ্লাস ফেটেছে কিনা যাচাই করুন।'
            : 'গোলানোর আগে বিসিজি পাউডার হিমায়ন সহ্য করে, তবে সাথে থাকা ডাইলুয়েন্ট অ্যাম্পুল জমতে দেওয়া যাবে না।',
      },
    };
  }
  if (partId === 'vial-mr') {
    return {
      status: 'warning',
      headline: {
        en: 'Protect MR Diluent From Freezing',
        bn: 'এমআর ডাইলুয়েন্ট জমা থেকে রক্ষা করুন',
      },
      guidance: {
        en: 'Freeze-dried MR cake tolerates sub-zero stores, but sterile diluent vials must stay +2°C–+8°C unfrozen to prevent ampoule fracture and thermal shock.',
        bn: 'এমআর পাউডার ঠান্ডায় টিকে থাকলেও ডাইলুয়েন্ট +২°সে–+৮°সে-এ অজমা রাখতে হবে নতুবা অ্যাম্পুল ভেঙে যেতে পারে।',
      },
    };
  }
  return {
    status: 'warning',
    headline: {
      en: 'Freeze Excursion (−2.4°C) · Unconditioned Ice Packs',
      bn: 'ফ্রিজ সতর্কতা (−২.৪°সে) · আনকন্ডিশন্ড আইস-প্যাক',
    },
    guidance: {
      en: 'Packing −20°C rock-frozen ice packs without 0°C conditioning freezes adjacent Penta, PCV, fIPV, and TCV vials—always condition until ice sloshes inside.',
      bn: 'কন্ডিশনিং ছাড়াই −২০°সে-এর বরফ প্যাক বসালে পাশের পেন্টা, পিসিভি, এফআইপিভি ও টিসিভি ভায়াল জমে নষ্ট হয়ে যায়।',
    },
  };
}
