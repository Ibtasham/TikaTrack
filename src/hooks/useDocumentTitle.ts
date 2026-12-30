import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '../i18n';

interface RouteMeta {
  titleKey: string;
  descEn: string;
  descBn: string;
}

const ROUTE_META: Record<string, RouteMeta> = {
  '/': {
    titleKey: 'nav.home',
    descEn: 'Bilingual offline-first immunization continuity platform for Bangladesh families and community health workers.',
    descBn: 'বাংলাদেশের পরিবার ও স্বাস্থ্যকর্মীদের জন্য দ্বিভাষিক ও অফলাইন-প্রথম টিকাদান সহায়ক প্ল্যাটফর্ম।',
  },
  '/vaccines': {
    titleKey: 'nav.vaccines',
    descEn: 'Browse Bangladesh EPI and lifespan vaccine monographs with clinical governance status and source links.',
    descBn: 'সূত্র ও পর্যালোচনা অবস্থাসহ বাংলাদেশ ইপিআই ও সকল বয়সের টিকার তথ্য দেখুন।',
  },
  '/schedule': {
    titleKey: 'nav.schedule',
    descEn: 'All-ages Bangladesh EPI and lifespan vaccination timeline from newborn through 65+ seniors.',
    descBn: 'নবজাতক থেকে ৬৫+ প্রবীণ পর্যন্ত বাংলাদেশ ইপিআই ও পূর্ণাঙ্গ টিকাদান সূচি।',
  },
  '/tracker': {
    titleKey: 'nav.tracker',
    descEn: 'Record family vaccination doses, audit record quality, track WHO child growth, and print bilingual EPI cards.',
    descBn: 'পরিবারের টিকার ডোজ নথিভুক্ত করুন, রেকর্ডের মান যাচাই করুন এবং প্রিন্টযোগ্য কার্ড তৈরি করুন।',
  },
  '/centres': {
    titleKey: 'nav.centres',
    descEn: 'Search 175 verified government, private, NGO, and hospital vaccination centres across all 64 districts.',
    descBn: '৬৪ জেলায় ১৭৫টি সরকারি, বেসরকারি, এনজিও ও হাসপাতাল টিকাদান কেন্দ্র খুঁজুন।',
  },
  '/tikabot': {
    titleKey: 'nav.tikabot',
    descEn: 'Source-cited bilingual immunization assistant with offline retrieval and clinical safety gating.',
    descBn: 'অফলাইন সার্চ ও নিরাপদ সূত্রসহ দ্বিভাষিক টিকাবিষয়ক সহকারী টিকাবট।',
  },
  '/reminders': {
    titleKey: 'nav.reminders',
    descEn: 'Upcoming dose reminders, SMS/WhatsApp plain-text sharing, .ics calendar exports, and quiet-hours controls.',
    descBn: 'আসন্ন ডোজের রিমাইন্ডার, SMS/WhatsApp বার্তা শেয়ার ও ক্যালেন্ডার এক্সপোর্ট।',
  },
  '/passport': {
    titleKey: 'nav.passport',
    descEn: 'Offline-verifiable signed QR vaccination passport with optional biometric or PIN vault lock.',
    descBn: 'অফলাইনে যাচাইযোগ্য স্বাক্ষরিত QR টিকা পাসপোর্ট ও বায়োমেট্রিক/PIN সুরক্ষা।',
  },
  '/outreach': {
    titleKey: 'nav.outreach',
    descEn: 'Consent-first community health worker outreach, overdue follow-ups, ward micro-planning, and CSV import.',
    descBn: 'সম্মতি-প্রথম স্বাস্থ্যকর্মী ফলো-আপ, এলাকাভিত্তিক মাইক্রো-প্ল্যান ও অফলাইন সিঙ্ক কিউ।',
  },
  '/impact': {
    titleKey: 'nav.impact',
    descEn: 'Zero-PII event-based impact measurement, separated verification tiers, and small-group privacy protection.',
    descBn: 'ব্যক্তিগত তথ্যবিহীন ইমপ্যাক্ট পরিমাপ, ৪টি যাচাই স্তর ও গোপনীয়তা সুরক্ষা।',
  },
  '/partner': {
    titleKey: 'nav.partner',
    descEn: 'Clinic and NGO partner portal with issuer signing, role controls, and editable B2B2C pricing scenarios.',
    descBn: 'ক্লিনিক ও এনজিও পার্টনার পোর্টাল, স্বাক্ষর যাচাই ও মূল্য অনুমান ক্যালকুলেটর।',
  },
  '/evidence': {
    titleKey: 'nav.evidence',
    descEn: 'Clinical evidence governance registry, source sufficiency status, and unresolved conflict disclosures.',
    descBn: 'ক্লিনিকাল প্রমাণ ও সূত্রের অবস্থা এবং অমীমাংসিত তথ্য-দ্বন্দ্বের তালিকা।',
  },
  '/showcase': {
    titleKey: 'nav.showcase',
    descEn: 'Hult Prize interactive showcase with sourced Bangladesh indicators, live demo links, SDG 3 alignment, and honest traction.',
    descBn: 'হাল্ট প্রাইজ শোকেস মোড: যাচাইকৃত বাংলাদেশ সূচক, কার্যকর ডেমো লিংক, SDG 3 ও সৎ অগ্রগতি।',
  },
  '/cold-chain': {
    titleKey: 'nav.coldChain',
    descEn: 'Interactive 3D WHO PQS vaccine carrier and VVM heat-excursion cold-chain lab.',
    descBn: 'ইন্টারঅ্যাক্টিভ ৩ডি WHO PQS ভ্যাকসিন ক্যারিয়ার ও VVM তাপমাত্রা ল্যাব।',
  },
  '/readiness': {
    titleKey: 'nav.readiness',
    descEn: 'Personalized Hajj, travel, pregnancy, chronic illness, and senior vaccination readiness checklists.',
    descBn: 'হজ, ভ্রমণ, গর্ভাবস্থা, দীর্ঘস্থায়ী রোগ ও প্রবীণ টিকা প্রস্তুতি তালিকা।',
  },
  '/analytics': {
    titleKey: 'nav.analytics',
    descEn: 'Family immunization completion charts, upcoming windows, and printable coverage reports.',
    descBn: 'পরিবারের টিকাদান সম্পন্নতার চার্ট, আসন্ন ডোজ ও প্রিন্টযোগ্য প্রতিবেদন।',
  },
  '/compare': {
    titleKey: 'nav.compare',
    descEn: 'Compare vaccines side by side across schedule, route, doses, cold-chain, and evidence status.',
    descBn: 'টিকাগুলোর সূচি, প্রয়োগের পথ, ডোজ ও কোল্ড-চেইন পাশাপাশি তুলনা করুন।',
  },
  '/privacy': {
    titleKey: 'nav.privacy',
    descEn: 'Inspect browser storage usage, verify SHA-256 backup integrity, export, or erase local data.',
    descBn: 'ডিভাইস স্টোরেজ ব্যবহার, SHA-256 ব্যাকআপ যাচাই, এক্সপোর্ট ও ডেটা মোছার নিয়ন্ত্রণ।',
  },
  '/auth': {
    titleKey: 'nav.auth',
    descEn: 'Optional cloud sync account settings. Local-first tracking works without signing in.',
    descBn: 'ঐচ্ছিক ক্লাউড সিঙ্ক অ্যাকাউন্ট। সাইন-ইন ছাড়াই অফলাইনে ব্যবহার করা যায়।',
  },
  '/about': {
    titleKey: 'nav.about',
    descEn: 'TikaTrack mission, methodology, data sources, helpline 16263, and medical disclaimer.',
    descBn: 'টিকাট্র্যাকের লক্ষ্য, পদ্ধতি, তথ্যসূত্র, স্বাস্থ্য বাতায়ন ১৬২৬৩ ও সতর্কবার্তা।',
  },
};

/**
 * Keeps `document.title`, `<meta name="description">`, and a polite live-region
 * route announcement synced across client-side navigations in EN/BN.
 */
export function useDocumentTitle(): string {
  const { pathname } = useLocation();
  const { t, language } = useI18n();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const matched =
      ROUTE_META[pathname] ??
      (pathname.startsWith('/vaccines/') ? ROUTE_META['/vaccines'] : undefined);

    const pageTitle = matched ? t(matched.titleKey) : 'TikaTrack';
    const fullTitle = pathname === '/' ? `TikaTrack — ${t('app.tagline')}` : `${pageTitle} · TikaTrack`;
    document.title = fullTitle;
    setAnnouncement(fullTitle);

    if (matched) {
      const desc = language === 'bn' ? matched.descBn : matched.descEn;
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', desc);
    }
  }, [pathname, language, t]);

  return announcement;
}
