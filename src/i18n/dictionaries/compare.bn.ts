/* ---------------------------------------------------------------------------
 * Bangla (বাংলা) strings.
 *
 * Kept in sync with the other language file: `npm run test` fails when a key
 * exists in one language but not the other.
 * ------------------------------------------------------------------------- */
import type { TranslationDictionary } from '../types';

export const bn: TranslationDictionary = {
  'compare.title': 'টিকার তুলনা',
  'compare.subtitle': 'দুই থেকে চারটি টিকা বেছে নিন এবং পাশাপাশি দেখুন',
  'compare.picker': 'টিকা বেছে নিন',
  'compare.selected': '{1}টির মধ্যে {0}টি নির্বাচিত',
  'compare.hint': 'তুলনা করতে কমপক্ষে দুইটি টিকা বেছে নিন।',
  'compare.limit': 'সর্বোচ্চ {0}টি টিকা তুলনা করা যাবে।',
  'compare.clear': 'নির্বাচন মুছে ফেলুন',
  'compare.attribute.name': 'টিকা',
  'compare.attribute.fullName': 'পূর্ণ নাম',
  'compare.attribute.disease': 'প্রতিরোধ করে',
  'compare.attribute.category': 'ধরন',
  'compare.attribute.schedule': 'সূচি',
  'compare.attribute.doses': 'ডোজ সংখ্যা',
  'compare.attribute.efficacy': 'কার্যকারিতা',
  'compare.attribute.ageGroup': 'বয়স গোষ্ঠী',
  'compare.attribute.introduced': 'বাংলাদেশে চালু',
  'compare.attribute.commonEffects': 'সাধারণ পার্শ্বপ্রতিক্রিয়া',
  'compare.attribute.seriousEffects': 'বিরল তবে গুরুতর',
  'compare.attribute.contraindications': 'কারা নেবেন না',
  'compare.attribute.platform': 'টিকার ধরন / প্ল্যাটফর্ম',
  'compare.attribute.route': 'প্রয়োগের পথ ও স্থান',
  'compare.attribute.doseVolume': 'ডোজের পরিমাণ',
  'compare.attribute.coldChain': 'কোল্ড-চেইন সংরক্ষণ',
  'compare.attribute.dosingProtocol': 'ব্যবধান ও ক্যাচ-আপ',
  'compare.attribute.immunityProfile': 'সুরক্ষা ও স্থায়িত্ব',
  'compare.attribute.specialPopulations': 'গর্ভাবস্থা ও বিশেষ গোষ্ঠী',
  'compare.attribute.formulations': 'অনুমোদিত ফর্মুলেশন',
  'compare.attribute.source': 'উৎস',
  'compare.print': 'তুলনা প্রিন্ট করুন',
  'compare.empty': 'এখনো কোনো টিকা নির্বাচিত হয়নি',
  'compare.addFirst': 'পাশাপাশি তুলনা দেখতে অন্তত একটি টিকা যোগ করুন।',
  'compare.addSecond': 'তুলনা করতে আরেকটি টিকা যোগ করুন।',
  'compare.browse': 'টিকার তালিকা দেখুন',
  'compare.remove': 'সরান',
  'compare.attribute': 'বৈশিষ্ট্য',
  'compare.differencesOnly': 'শুধু পার্থক্য',
  'compare.copyLink': 'শেয়ার লিংক কপি করুন',
  'compare.linkCopied': 'তুলনার লিংক কপি হয়েছে',
  'compare.allIdentical': 'নির্বাচিত টিকাগুলোর প্রদর্শিত সব বৈশিষ্ট্য একই রকম।',
};
