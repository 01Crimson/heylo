export const INTERESTS = [
  'Gaming', 'Anime', 'Music', 'Movies', 'Technology', 'Programming', 'Sports', 'Traveling',
  'Photography', 'Fitness', 'Art', 'Fashion', 'Food', 'Pets', 'Books', 'K-Pop', 'Education',
  'Business', 'Memes',
];

export const PERSONALITIES = [
  'Introvert', 'Extrovert', 'Ambivert', 'Friendly', 'Funny', 'Shy', 'Talkative', 'Chill',
  'Serious', 'Adventurous', 'Creative', 'Curious',
];

export const PURPOSES = [
  'Make new friends', 'Casual conversations', 'Language exchange', 'Find gaming buddies',
  'Meet international people', 'Share common interests', 'Study together',
];

export const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non-binary', label: 'Non-binary' },
] as const;

export const STYLES = [
  { value: 'listener', label: 'I mostly listen' },
  { value: 'balanced', label: 'A bit of both' },
  { value: 'talker', label: 'I love to talk' },
] as const;

export const LANGUAGES = [
  'English', 'Filipino', 'Cebuano', 'Ilocano', 'Japanese', 'Korean', 'Spanish', 'Mandarin',
  'Cantonese', 'Arabic', 'Bengali', 'Dutch', 'French', 'German', 'Greek', 'Hebrew', 'Hindi',
  'Indonesian', 'Italian', 'Malay', 'Persian', 'Polish', 'Portuguese', 'Punjabi', 'Romanian',
  'Russian', 'Swahili', 'Swedish', 'Tagalog', 'Tamil', 'Telugu', 'Thai', 'Turkish', 'Ukrainian',
  'Urdu', 'Vietnamese',
];

const COUNTRY_CODES =
  'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW'.split(
    ' ',
  );

const names = new Intl.DisplayNames(['en'], { type: 'region' });
export const countryName = (code: string) => names.of(code) ?? code;

export const COUNTRIES = COUNTRY_CODES.map((code) => ({ value: code, label: countryName(code) })).sort(
  (a, b) => a.label.localeCompare(b.label),
);

/** Windows has no flag emoji, and shows the two letters instead. Both read fine. */
export const countryFlag = (code: string) =>
  String.fromCodePoint(...[...code].map((letter) => 0x1f1a5 + letter.charCodeAt(0)));
