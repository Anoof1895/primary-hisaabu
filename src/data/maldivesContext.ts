/**
 * Reusable Maldives contextual datasets for procedural Grade 4 & 5 worksheets.
 * Includes authentic names, islands/atolls, MVR shop items, Hijri observances,
 * and official Maldives Meteorological Service datasets from the NIE syllabus PDF (pages 59-63).
 */

export const MALDIVIAN_STUDENTS = [
  'Aishath',
  'Mariyam',
  'Ahmed',
  'Zahil',
  'Haifa',
  'Ibrahim',
  'Fathimath',
  'Ali',
  'Amina',
  'Hassan',
  'Mohamed',
  'Khadheeja',
  'Yoosuf',
  'Zoya',
  'Rayaan',
  'Laila',
  'Nihad',
  'Shaffa',
] as const;

export interface MaldivianIsland {
  name: string;
  atoll: string;
  display: string;
}

export const MALDIVIAN_ISLANDS: readonly MaldivianIsland[] = [
  { name: 'Malé', atoll: 'Kaafu', display: 'Malé' },
  { name: "Hulhule'", atoll: 'Kaafu', display: "Hulhule'" },
  { name: 'Gan', atoll: 'Seenu (Addu)', display: 'Addu (Gan)' },
  { name: 'Fuvahmulah', atoll: 'Gnaviyani', display: 'Fuvahmulah' },
  { name: 'Kulhudhuffushi', atoll: 'Haa Dhaalu', display: 'Kulhudhuffushi' },
  { name: 'Kadhdhoo', atoll: 'Laamu', display: 'Laamu Kadhdhoo' },
  { name: 'Kaadedhoo', atoll: 'Gaafu Dhaalu', display: 'Gaafu Dhaalu Kaadedhoo' },
  { name: 'Mahibadhoo', atoll: 'Alifu Dhaalu', display: 'Mahibadhoo' },
  { name: 'Eydhafushi', atoll: 'Baa', display: 'Eydhafushi' },
  { name: 'Thinadhoo', atoll: 'Gaafu Dhaalu', display: 'Thinadhoo' },
  { name: 'Hanimaadhoo', atoll: 'Haa Dhaalu', display: 'Hanimaadhoo' },
  { name: 'Naifaru', atoll: 'Lhaviyani', display: 'Naifaru' },
  { name: 'Hithadhoo', atoll: 'Seenu (Addu)', display: 'Hithadhoo' },
] as const;

export interface MvrShopItem {
  name: string;
  unit: string;
  priceMvr: number;
}

export const MVR_SHOP_ITEMS: readonly MvrShopItem[] = [
  { name: 'Exercise book', unit: 'each', priceMvr: 12.5 },
  { name: 'Geometry set', unit: 'set', priceMvr: 42.0 },
  { name: 'Pencil box', unit: 'each', priceMvr: 35.75 },
  { name: 'Plastic ruler (30 cm)', unit: 'each', priceMvr: 8.5 },
  { name: 'Water bottle', unit: 'each', priceMvr: 65.0 },
  { name: 'School backpack', unit: 'each', priceMvr: 245.0 },
  { name: 'Storybook', unit: 'copy', priceMvr: 68.5 },
  { name: 'Canned tuna', unit: 'tin', priceMvr: 18.25 },
  { name: 'Kurumba (young coconut)', unit: 'each', priceMvr: 15.0 },
  { name: 'Mango juice pack', unit: 'pack', priceMvr: 22.5 },
  { name: 'Ferry ticket', unit: 'trip', priceMvr: 25.0 },
  { name: 'Packet of biscuits', unit: 'pack', priceMvr: 14.75 },
] as const;

export interface HijriObservance {
  name: string;
  hijriDay: number;
  hijriMonth: string;
  note: string;
}

export const HIJRI_OBSERVANCES: readonly HijriObservance[] = [
  {
    name: 'Islamic New Year',
    hijriDay: 1,
    hijriMonth: 'Muharram',
    note: 'First day of the Hijri calendar year.',
  },
  {
    name: 'Start of Ramadan',
    hijriDay: 1,
    hijriMonth: 'Ramadan',
    note: 'Beginning of the holy month of fasting.',
  },
  {
    name: 'Eid-ul-Fitr',
    hijriDay: 1,
    hijriMonth: 'Shawwal',
    note: 'Festival celebrating the completion of Ramadan.',
  },
  {
    name: 'Start of Hajj',
    hijriDay: 8,
    hijriMonth: 'Dhul-Hijjah',
    note: 'Annual pilgrimage rituals begin on 8 Dhul-Hijjah.',
  },
  {
    name: 'Day of Arafah',
    hijriDay: 9,
    hijriMonth: 'Dhul-Hijjah',
    note: 'Key day of the Hajj pilgrimage.',
  },
  {
    name: 'Eid-ul-Adha',
    hijriDay: 10,
    hijriMonth: 'Dhul-Hijjah',
    note: 'Festival of Sacrifice celebrated on 10 Dhul-Hijjah.',
  },
] as const;

/**
 * Official Maldives Meteorological Service temperature datasets
 * cited in the NIE Grade 4 & 5 Revised Mathematics Syllabus (pages 59-63).
 */
export const MET_SERVICE_HOTTEST_DAY_2024 = {
  title: 'Feels-like temperature on 3 April 2024 (11:00 hrs)',
  source: 'The Maldives Meteorological Service, 2024',
  unit: '°C' as const,
  readings: [
    { island: "Hulhule'", tempC: 46.3 },
    { island: 'Laamu Kadhdhoo', tempC: 41.9 },
    { island: 'Gaafu Dhaalu Kaadedhoo', tempC: 43.6 },
    { island: 'Seenu Gan', tempC: 40.8 },
  ] as const,
} as const;

export const MET_SERVICE_LAAMU_GAN_MONTHLY_MAX = {
  title: 'Maximum monthly temperature of L. Gan',
  location: 'L. Gan',
  source: 'The Maldives Meteorological Service (NIE Syllabus p. 63)',
  unit: '°C' as const,
  months: [
    { month: 'Jan', tempC: 30.7 },
    { month: 'Feb', tempC: 31.1 },
    { month: 'Mar', tempC: 31.6 },
    { month: 'Apr', tempC: 31.3 },
    { month: 'May', tempC: 31.1 },
    { month: 'Jun', tempC: 30.8 },
    { month: 'Jul', tempC: 30.8 },
    { month: 'Aug', tempC: 30.7 },
    { month: 'Sep', tempC: 30.5 },
    { month: 'Oct', tempC: 30.6 },
    { month: 'Nov', tempC: 30.5 },
    { month: 'Dec', tempC: 30.6 },
  ] as const,
} as const;

export const MALDIVIAN_COUNT_CONTEXTS = [
  'library books across atoll schools',
  'solar panels installed on island roofs',
  'fishery catch recorded in kilograms',
  'coconut seedlings planted across an atoll',
  'ferry passengers counted in a year',
] as const;
