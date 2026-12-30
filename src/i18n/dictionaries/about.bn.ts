/* ---------------------------------------------------------------------------
 * Bangla (বাংলা) strings.
 *
 * Kept in sync with the other language file: `npm run test` fails when a key
 * exists in one language but not the other.
 * ------------------------------------------------------------------------- */
import type { TranslationDictionary } from '../types';

export const bn: TranslationDictionary = {
  'about.title': 'টিকাট্র্যাক সম্পর্কে',
  'about.subtitle': 'টিকাট্র্যাক কী, কী নয়, এবং তথ্য কোথা থেকে আসে।',
  'about.mission.title': 'কেন এটি তৈরি',
  'about.mission.body':
    'বাংলাদেশের টিকাদান নির্দেশিকা নানা PDF, সার্কুলার ও হটলাইন স্ক্রিপ্টে, দুই ভাষায় ছড়ানো এবং বদলাতে থাকে। পরিবারের যে অংশটুকু সত্যিই দরকার, টিকাট্র্যাক সেটাকে একটি অফলাইন-ফার্স্ট জায়গায় নিয়ে আসে।',
  'about.whatItIs.title': 'টিকাট্র্যাক যা করে',
  'about.whatItIs.body':
    'এটি আপনার পরিবারের টিকার রেকর্ড এই ব্রাউজারে রাখে, জাতীয় সূচি থেকে কী বকেয়া তা হিসাব করে, কেন্দ্র খুঁজতে সাহায্য করে, এবং বাকি ডোজগুলো আপনার ফোনের ক্যালেন্ডারে যোগ করে দেয়। সবকিছু লোকালি চলে।',
  'about.whatItIsNot.title': 'টিকাট্র্যাক যা নয়',
  'about.whatItIsNot.body':
    'এটি সরকারি সেবা নয়, চিকিৎসা কর্তৃপক্ষ নয়, এবং স্বাস্থ্যকর্মীর বিকল্প নয়। এটি অ্যাপয়েন্টমেন্ট বুক করতে বা সরকারি সনদ দিতে পারে না।',
  'about.sources.title': 'তথ্যের উৎস',
  'about.sources.body':
    'প্রতিটি টিকা ও কেন্দ্রের তথ্যের সঙ্গে তার যাচাইয়ের সূত্র দেওয়া আছে — ডিজিএইচএস ও ইপিআই কর্মসূচি, WHO ও ইউনিসেফের দেশীয় নথি, এবং প্রকাশ্য প্রস্তুতকারক নির্দেশিকা।',
  'about.tech.title': 'কীভাবে তৈরি',
  'about.tech.body':
    'React 19, TypeScript ও Tailwind CSS v4 — Vite 8 দিয়ে বান্ডল করা এবং Express 4 ব্যাকএন্ডসমর্থিত। প্রোফাইল ডিফল্টভাবে আপনার ব্রাউজারেই থাকে; ঐচ্ছিক Firebase বা PostgreSQL সিঙ্ক এবং ভেন্ডর-নিরপেক্ষ SMTP/Resend ইমেইল রিমাইন্ডার কনফিগার করলেই চালু হয় (কোনো Gmail OAuth নেই)। ডিজিটাল QR পাসপোর্ট ডিভাইসেই তৈরি হয় এবং ঐচ্ছিক WebAuthn বা ৬-ডিজিট PIN দিয়ে সুরক্ষিত থাকে।',
  'about.disclaimer.title': 'চিকিৎসা সংক্রান্ত সতর্কতা',
  'about.disclaimer.body':
    'এখানকার তথ্য প্রকাশ্য নির্দেশিকা থেকে নেওয়া এবং সর্বশেষ সার্কুলারের চেয়ে পিছিয়ে থাকতে পারে। সবসময় একজন নিবন্ধিত স্বাস্থ্যকর্মী বা ১৬২৬৩ নম্বরে নিশ্চিত হয়ে নিন।',
  'about.links.title': 'সরকারি উৎস',
  'about.hotline': 'জাতীয় স্বাস্থ্য হটলাইন',
  'about.version': 'সংস্করণ',
  'about.license': 'MIT লাইসেন্সের অধীনে প্রকাশিত',
  'about.evidence.title': 'প্রমাণভিত্তিক যাচাই ও অমীমাংসিত বিষয়',
  'about.evidence.body':
    'প্রতিটি ক্লিনিকাল তথ্য নিবন্ধিত উৎসের সাথে যুক্ত। জাতীয় প্রাথমিক নথি অসম্পূর্ণ বা অস্পষ্ট হলে টিকাট্র্যাক অনুমান না করে সেটি স্পষ্টভাবে তালিকাভুক্ত রাখে।',
  'about.evidence.versionLabel': 'নলেজ বেস',
  'about.evidence.sourcesLabel': 'নিবন্ধিত উৎস',
  'about.evidence.resolvedLabel': 'সূত্রসহ সমাধানকৃত',
  'about.evidence.openLabel': 'অমীমাংসিত বিষয়',
  'about.evidence.reviewedOn': 'সর্বশেষ পর্যালোচনা: {0}',
  'about.evidence.openHeading': 'যাচাইয়ের অপেক্ষায় থাকা বিষয়সমূহ',
  'about.resources.title': 'প্রজেক্ট নথিপত্র ও ডেমো',
  'about.resources.subtitle':
    'বন্ধু, শিক্ষক বা রিভিউয়ারদের সাথে শেয়ার করার জন্য লাইভ কোডবেস থেকে তৈরি ডাউনলোডযোগ্য ফাইল।',
  'about.resources.pdfTitle': 'সম্পূর্ণ প্রজেক্ট বিশ্লেষণ (PDF)',
  'about.resources.pdfMeta': '১২ পৃষ্ঠা · আর্কিটেকচার, ডেটা, API ও রোডম্যাপ',
  'about.resources.docxTitle': 'পূর্ণাঙ্গ সারসংক্ষেপ (Word)',
  'about.resources.docxMeta': 'পরামর্শ ও সম্পাদনার জন্য .docx ফাইল',
  'about.resources.videoTitle': 'ডেমো ভিডিও (MP4)',
  'about.resources.videoMeta': '২ মিনিটের বর্ণনাসহ প্রজেক্ট ভিডিও',
  'about.resources.openAction': 'খুলুন',
};
