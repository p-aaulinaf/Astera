// Known CAD/USD pricing tiers for major subscription services, so users pick a real
// plan instead of typing a price by hand. This data needs periodic manual review --
// there's no reliable live pricing API for these services, so treat these as
// "best known as of the last update" rather than guaranteed current.
// Last reviewed: July 2026.

export type BillingFrequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly' | 'variable';
export type Currency = 'CAD' | 'USD';

export interface PriceTier {
  label: string;
  price: number;
  frequency: BillingFrequency;
  currency: Currency;
  estimated?: boolean;
}

// Normalizes alternate naming (e.g. ChatGPT-generated data using "annual" instead
// of this app's "yearly") so tier data from any source plugs in without edits.
function normalizeFrequency(freq: string): BillingFrequency {
  if (freq === 'annual' || freq === 'annually') return 'yearly';
  return freq as BillingFrequency;
}

type RawTier = Omit<PriceTier, 'frequency'> & { frequency: string };

const RAW_TIERS: Record<string, RawTier[]> = {
  // =========================================================
  // VIDEO STREAMING
  // =========================================================
  Netflix: [
    { label: 'Standard with ads', price: 7.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard', price: 18.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 23.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Disney+': [
    { label: 'Standard with ads', price: 8.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard', price: 15.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 16.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Crave: [
    { label: 'Basic with ads', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard with ads', price: 14.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium ad-free', price: 22, frequency: 'monthly', currency: 'CAD' },
  ],
  
  'Prime Video': [
    { label: 'Ad-free upgrade', price: 2.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Apple TV+': [
    { label: 'Monthly', price: 14.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Paramount+': [
    { label: 'Essential', price: 8.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 13.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'YouTube Premium': [
    { label: 'Individual', price: 15.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 26.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student', price: 8.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium Lite', price: 8.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'CBC Gem Premium': [
    { label: 'Premium', price: 5.99, frequency: 'monthly', currency: 'CAD' },
  ],
  STACKTV: [
    { label: 'Monthly', price: 14.99, frequency: 'monthly', currency: 'CAD' },
  ],
  RiverTV: [
    { label: 'Basic', price: 16.99, frequency: 'monthly', currency: 'CAD' },
  ],
  BritBox: [
    { label: 'Monthly', price: 10.99, frequency: 'monthly', currency: 'CAD' },
  ],
  AcornTV: [
    { label: 'Monthly', price: 8.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Shudder: [
    { label: 'Monthly', price: 7.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Crunchyroll: [
    { label: 'Fan', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Mega Fan', price: 12.49, frequency: 'monthly', currency: 'CAD' },
    { label: 'Ultimate Fan', price: 17.49, frequency: 'monthly', currency: 'CAD' },
  ],
  Hayu: [
    { label: 'Monthly', price: 6.99, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // SPORTS
  // =========================================================
  'Sportsnet+': [
    { label: 'Standard', price: 24.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 34.99, frequency: 'monthly', currency: 'CAD' },
  ],
  TSN: [
    { label: 'Monthly', price: 19.99, frequency: 'monthly', currency: 'CAD' },
  ],
  DAZN: [
    { label: 'Standard — 12-month commitment', price: 24.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard — flexible', price: 34.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Ultimate — 12-month commitment', price: 49.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Fubo: [
    { label: 'Entertainment', price: 26.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Sports', price: 31.49, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 42.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'NBA League Pass': [
    { label: 'League Pass', price: 24.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'League Pass Premium', price: 34.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'MLB.TV': [
    { label: 'Monthly', price: 29.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'MLS Season Pass': [
    { label: 'Monthly', price: 19.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'UFC Fight Pass': [
    { label: 'Monthly', price: 11.99, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // MUSIC AND AUDIO
  // =========================================================
  Spotify: [
    { label: 'Individual', price: 13.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Duo', price: 19.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 23.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student', price: 6.39, frequency: 'monthly', currency: 'CAD' },
  ],
  'Apple Music': [
    { label: 'Individual', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 19.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student', price: 5.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'YouTube Music Premium': [
    { label: 'Individual', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 17.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student', price: 6.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Amazon Music Unlimited': [
    { label: 'Individual', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Prime member individual', price: 10.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 17.99, frequency: 'monthly', currency: 'CAD' },
  ],
  TIDAL: [
    { label: 'Individual', price: 10.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 16.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student', price: 5.49, frequency: 'monthly', currency: 'CAD' },
  ],
  Deezer: [
    { label: 'Premium', price: 12.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Duo', price: 17.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 19.99, frequency: 'monthly', currency: 'CAD' },
  ],
  SiriusXM: [
    { label: 'Music and Entertainment', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Platinum', price: 23.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Audible: [
    { label: 'Premium Plus', price: 14.95, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // CLOUD STORAGE
  // =========================================================
  'iCloud+': [
    { label: '50 GB', price: 1.29, frequency: 'monthly', currency: 'CAD' },
    { label: '200 GB', price: 3.99, frequency: 'monthly', currency: 'CAD' },
    { label: '2 TB', price: 12.99, frequency: 'monthly', currency: 'CAD' },
    { label: '6 TB', price: 39.99, frequency: 'monthly', currency: 'CAD' },
    { label: '12 TB', price: 79.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Google One': [
    { label: 'Basic — 100 GB', price: 2.79, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard — 200 GB', price: 3.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium — 2 TB', price: 13.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium — 5 TB', price: 34.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Microsoft 365': [
    { label: 'Basic', price: 2, frequency: 'monthly', currency: 'CAD' },
    { label: 'Basic annual', price: 19, frequency: 'annual', currency: 'CAD' },
    { label: 'Personal', price: 11.5, frequency: 'monthly', currency: 'CAD' },
    { label: 'Family', price: 14.5, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 27, frequency: 'monthly', currency: 'CAD' },
  ],
  Dropbox: [
    { label: 'Plus — 2 TB', price: 15.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Professional', price: 25.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Proton Drive': [
    { label: 'Drive Plus', price: 5.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Proton Unlimited', price: 12.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Sync.com': [
    { label: 'Solo Basic', price: 8, frequency: 'monthly', currency: 'CAD' },
    { label: 'Solo Professional', price: 24, frequency: 'monthly', currency: 'CAD' },
  ],
  pCloud: [
    { label: 'Premium — 500 GB', price: 6.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium Plus — 2 TB', price: 13.99, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // AI
  // =========================================================
  ChatGPT: [
    { label: 'Plus', price: 20, frequency: 'monthly', currency: 'USD' },
    { label: 'Pro', price: 200, frequency: 'monthly', currency: 'USD' },
  ],
  Claude: [
    { label: 'Pro', price: 20, frequency: 'monthly', currency: 'USD' },
    { label: 'Max 5x', price: 100, frequency: 'monthly', currency: 'USD' },
    { label: 'Max 20x', price: 200, frequency: 'monthly', currency: 'USD' },
  ],
  Perplexity: [
    { label: 'Pro', price: 20, frequency: 'monthly', currency: 'USD' },
    { label: 'Max', price: 200, frequency: 'monthly', currency: 'USD' },
  ],
  Midjourney: [
    { label: 'Basic', price: 10, frequency: 'monthly', currency: 'USD' },
    { label: 'Standard', price: 30, frequency: 'monthly', currency: 'USD' },
    { label: 'Pro', price: 60, frequency: 'monthly', currency: 'USD' },
    { label: 'Mega', price: 120, frequency: 'monthly', currency: 'USD' },
  ],
  'GitHub Copilot': [
    { label: 'Pro', price: 10, frequency: 'monthly', currency: 'USD' },
    { label: 'Pro+', price: 39, frequency: 'monthly', currency: 'USD' },
  ],
  Cursor: [
    { label: 'Pro', price: 20, frequency: 'monthly', currency: 'USD' },
    { label: 'Ultra', price: 200, frequency: 'monthly', currency: 'USD' },
  ],
  Runway: [
    { label: 'Standard', price: 15, frequency: 'monthly', currency: 'USD' },
    { label: 'Pro', price: 35, frequency: 'monthly', currency: 'USD' },
    { label: 'Unlimited', price: 76, frequency: 'monthly', currency: 'USD' },
  ],
  ElevenLabs: [
    { label: 'Starter', price: 5, frequency: 'monthly', currency: 'USD' },
    { label: 'Creator', price: 22, frequency: 'monthly', currency: 'USD' },
    { label: 'Pro', price: 99, frequency: 'monthly', currency: 'USD' },
  ],
  Grammarly: [
    { label: 'Pro monthly', price: 40, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Pro annual', price: 192, frequency: 'annual', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // PRODUCTIVITY
  // =========================================================
  'Canva Pro': [
    { label: 'Individual', price: 17.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Notion: [
    { label: 'Plus', price: 16, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business', price: 33.5, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Evernote: [
    { label: 'Personal', price: 18.49, frequency: 'monthly', currency: 'CAD' },
    { label: 'Professional', price: 23.99, frequency: 'monthly', currency: 'CAD' },
  ],
  Todoist: [
    { label: 'Pro', price: 7, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business per user', price: 10, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  TickTick: [
    { label: 'Premium', price: 5.49, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Slack: [
    { label: 'Pro per user', price: 12, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business+ per user', price: 20, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Zoom: [
    { label: 'Workplace Pro', price: 22, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Workplace Business', price: 30, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Google Workspace': [
    { label: 'Business Starter per user', price: 9.2, frequency: 'monthly', currency: 'CAD' },
    { label: 'Business Standard per user', price: 18.4, frequency: 'monthly', currency: 'CAD' },
    { label: 'Business Plus per user', price: 28.4, frequency: 'monthly', currency: 'CAD' },
  ],
  'Figma Professional': [
    { label: 'Full seat', price: 22, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Dev seat', price: 16, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Miro: [
    { label: 'Starter per member', price: 11, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business per member', price: 22, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Zapier: [
    { label: 'Professional starting price', price: 27, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Team starting price', price: 94, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Make: [
    { label: 'Core', price: 14, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Pro', price: 24, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Teams', price: 40, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  HubSpot: [
    { label: 'Starter Customer Platform', price: 20, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // CREATIVE SOFTWARE
  // =========================================================
  'Adobe Creative Cloud Pro': [
    { label: 'All Apps', price: 91.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Single App', price: 45.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Adobe Lightroom': [
    { label: 'Lightroom — 1 TB', price: 15.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Adobe Photography Plan': [
    { label: 'Photoshop and Lightroom — 1 TB', price: 29.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Adobe Photoshop': [
    { label: 'Photoshop', price: 29.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Adobe Acrobat Pro': [
    { label: 'Acrobat Pro', price: 31.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Capture One': [
    { label: 'Pro monthly', price: 34, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  VSCO: [
    { label: 'Plus', price: 4.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Pro', price: 9.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Envato Elements': [
    { label: 'Individual', price: 22.5, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Epidemic Sound': [
    { label: 'Creator', price: 17.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Pro', price: 39.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Artlist: [
    { label: 'Music and SFX', price: 19.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Max', price: 49.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // GAMING
  // =========================================================
  'Xbox Game Pass': [
    { label: 'Essential', price: 13.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 18.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'PC Game Pass', price: 22.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Ultimate', price: 35.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'PlayStation Plus': [
    { label: 'Essential', price: 11.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Extra', price: 17.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 21.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Nintendo Switch Online': [
    { label: 'Individual monthly', price: 4.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Individual annual', price: 24.99, frequency: 'annual', currency: 'CAD' },
    { label: 'Family annual', price: 44.99, frequency: 'annual', currency: 'CAD' },
    { label: 'Expansion Pack individual', price: 63.99, frequency: 'annual', currency: 'CAD' },
    { label: 'Expansion Pack family', price: 99.99, frequency: 'annual', currency: 'CAD' },
  ],
  'EA Play': [
    { label: 'Monthly', price: 7.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 54.99, frequency: 'annual', currency: 'CAD' },
  ],
  'EA Play Pro': [
    { label: 'Monthly', price: 22.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 149.99, frequency: 'annual', currency: 'CAD' },
  ],
  'Ubisoft+': [
    { label: 'Classics', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 22.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'GeForce NOW': [
    { label: 'Performance', price: 13.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Ultimate', price: 27.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Discord Nitro': [
    { label: 'Nitro Basic', price: 3.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Nitro', price: 13.49, frequency: 'monthly', currency: 'CAD' },
  ],
  'Apple Arcade': [
    { label: 'Monthly', price: 8.99, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // FITNESS AND WELLNESS
  // =========================================================
  'Apple Fitness+': [
    { label: 'Monthly', price: 12.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99.99, frequency: 'annual', currency: 'CAD' },
  ],
  Strava: [
    { label: 'Monthly', price: 14.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99.99, frequency: 'annual', currency: 'CAD' },
  ],
  'MyFitnessPal Premium': [
    { label: 'Monthly', price: 27.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 109.99, frequency: 'annual', currency: 'CAD' },
  ],
  'Fitbit Premium': [
    { label: 'Monthly', price: 12.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 104.99, frequency: 'annual', currency: 'CAD' },
  ],
  'Garmin Connect+': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99.99, frequency: 'annual', currency: 'CAD' },
  ],
  Peloton: [
    { label: 'App One', price: 15.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'App+', price: 31.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'All-Access', price: 55, frequency: 'monthly', currency: 'CAD' },
  ],
  Calm: [
    { label: 'Monthly', price: 19.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 79.99, frequency: 'annual', currency: 'CAD' },
  ],
  Headspace: [
    { label: 'Monthly', price: 17.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 89.99, frequency: 'annual', currency: 'CAD' },
  ],
  Foodvisor: [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 23.99, frequency: 'annual', currency: 'CAD' },
  ],

  // =========================================================
  // FOOD DELIVERY
  // =========================================================
  'Uber One': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99.99, frequency: 'annual', currency: 'CAD' },
  ],
  DashPass: [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 96, frequency: 'annual', currency: 'CAD' },
  ],
  'Instacart+': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99, frequency: 'annual', currency: 'CAD' },
    { label: 'Costco member annual', price: 79, frequency: 'annual', currency: 'CAD' },
  ],
  'Skip+': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
  ],
  HelloFresh: [
    { label: 'Typical weekly order', price: 65, frequency: 'weekly', currency: 'CAD', estimated: true },
  ],
  'Chefs Plate': [
    { label: 'Typical weekly order', price: 50, frequency: 'weekly', currency: 'CAD', estimated: true },
  ],
  Goodfood: [
    { label: 'Typical weekly order', price: 65, frequency: 'weekly', currency: 'CAD', estimated: true },
  ],
  Factor: [
    { label: 'Typical weekly order', price: 78, frequency: 'weekly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // SHOPPING AND MEMBERSHIPS
  // =========================================================
  Costco: [
    { label: 'Gold Star membership', price: 65, frequency: 'annual', currency: 'CAD' },
    { label: 'Executive membership', price: 130, frequency: 'annual', currency: 'CAD' },
  ],
  'PC Optimum Insiders': [
    { label: 'Annual', price: 119, frequency: 'annual', currency: 'CAD' },
  ],
  'Walmart Delivery Pass': [
    { label: 'Monthly', price: 8.97, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 89, frequency: 'annual', currency: 'CAD' },
  ],
  'Triangle Select': [
    { label: 'Annual', price: 89, frequency: 'annual', currency: 'CAD' },
  ],
  'Amazon Prime': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 99.00, frequency: 'yearly', currency: 'CAD' },
    { label: 'Student Monthly', price: 4.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Student Annual', price: 49.00, frequency: 'yearly', currency: 'CAD' },
  ],
  // =========================================================
  // AUTOMOTIVE
  // =========================================================
  CAA: [
    { label: 'Basic', price: 75, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Plus', price: 120, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Premier', price: 155, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  OnStar: [
    { label: 'Connected Vehicle', price: 14.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Safety and Security', price: 39.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Tesla Premium Connectivity': [
    { label: 'Monthly', price: 13.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Annual', price: 139, frequency: 'annual', currency: 'CAD' },
  ],

  // =========================================================
  // SECURITY AND PRIVACY
  // =========================================================
  '1Password': [
    { label: 'Individual', price: 4, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Families', price: 6.75, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Bitwarden: [
    { label: 'Premium', price: 13.5, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Families', price: 54, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  NordVPN: [
    { label: 'Basic monthly', price: 17.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Plus monthly', price: 19.49, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Complete monthly', price: 21.49, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  ExpressVPN: [
    { label: 'Monthly', price: 17.5, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Surfshark: [
    { label: 'Starter monthly', price: 20.5, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'One monthly', price: 23, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Proton VPN': [
    { label: 'VPN Plus', price: 13.49, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Proton Unlimited', price: 17.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // LEARNING
  // =========================================================
  'Udemy Personal Plan': [
    { label: 'Monthly', price: 33.22, frequency: 'monthly', currency: 'CAD' },
  ],
  'Coursera Plus': [
    { label: 'Monthly', price: 80, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Annual', price: 540, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  Skillshare: [
    { label: 'Annual', price: 168, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  MasterClass: [
    { label: 'Standard', price: 180, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Plus', price: 240, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Premium', price: 276, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  'LinkedIn Premium': [
    { label: 'Premium Career', price: 39.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Premium Business', price: 69.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Duolingo Super': [
    { label: 'Individual monthly', price: 12.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Family annual', price: 120, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  'Duolingo Max': [
    { label: 'Individual monthly', price: 39.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Brilliant: [
    { label: 'Premium monthly', price: 32, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Premium annual', price: 192, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  Babbel: [
    { label: 'Monthly', price: 17.95, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Annual', price: 107.4, frequency: 'annual', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // NEWS AND READING
  // =========================================================
  'The Globe and Mail': [
    { label: 'Digital access', price: 29.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Toronto Star': [
    { label: 'Digital access', price: 19.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'The New York Times': [
    { label: 'News', price: 25, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'All Access', price: 40, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'The Athletic': [
    { label: 'Monthly', price: 9.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'The Wall Street Journal': [
    { label: 'Digital', price: 52, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Financial Times': [
    { label: 'Standard Digital', price: 59, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Premium Digital', price: 99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Medium: [
    { label: 'Monthly', price: 6.75, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Substack: [
    { label: 'Typical paid publication', price: 7, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // FINANCE
  // =========================================================
  YNAB: [
    { label: 'Monthly', price: 20, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Annual', price: 145, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  'Monarch Money': [
    { label: 'Monthly', price: 20, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Annual', price: 135, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  PocketSmith: [
    { label: 'Foundation', price: 15, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Flourish', price: 25, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Fortune', price: 40, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Quicken: [
    { label: 'Simplifi annual', price: 72, frequency: 'annual', currency: 'CAD', estimated: true },
    { label: 'Classic Deluxe annual', price: 96, frequency: 'annual', currency: 'CAD', estimated: true },
  ],
  'Wealthica Premium': [
    { label: 'Monthly', price: 15, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Annual', price: 120, frequency: 'annual', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // SMART HOME
  // =========================================================
  'Ring Home': [
    { label: 'Basic', price: 5.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Standard', price: 14.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Premium', price: 29.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Nest Aware': [
    { label: 'Nest Aware', price: 10, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Nest Aware Plus', price: 20, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'Arlo Secure': [
    { label: 'Single Camera', price: 7.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Unlimited Cameras', price: 17.99, frequency: 'monthly', currency: 'CAD' },
  ],
  'Blink Subscription': [
    { label: 'Basic', price: 4.99, frequency: 'monthly', currency: 'CAD' },
    { label: 'Plus', price: 15, frequency: 'monthly', currency: 'CAD' },
  ],

  // =========================================================
  // DATING
  // =========================================================
  Tinder: [
    { label: 'Plus', price: 19.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Gold', price: 34.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Platinum', price: 44.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Bumble: [
    { label: 'Premium', price: 49.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Hinge: [
    { label: 'Hinge+', price: 39.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'HingeX', price: 64.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],

  // =========================================================
  // WEBSITE AND E-COMMERCE
  // =========================================================
  Shopify: [
    { label: 'Starter', price: 7, frequency: 'monthly', currency: 'CAD' },
    { label: 'Basic', price: 49, frequency: 'monthly', currency: 'CAD' },
    { label: 'Grow', price: 132, frequency: 'monthly', currency: 'CAD' },
    { label: 'Advanced', price: 517, frequency: 'monthly', currency: 'CAD' },
  ],
  Squarespace: [
    { label: 'Personal', price: 25, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business', price: 36, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Commerce Basic', price: 40, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Commerce Advanced', price: 72, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Wix: [
    { label: 'Light', price: 17, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Core', price: 29, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business', price: 36, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business Elite', price: 159, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  Webflow: [
    { label: 'Basic site plan', price: 19, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'CMS site plan', price: 32, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business site plan', price: 53, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  'WordPress.com': [
    { label: 'Personal', price: 5, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Premium', price: 10, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Business', price: 33, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'Commerce', price: 59, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
  SiteGround: [
    { label: 'StartUp', price: 24.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'GrowBig', price: 34.99, frequency: 'monthly', currency: 'CAD', estimated: true },
    { label: 'GoGeek', price: 49.99, frequency: 'monthly', currency: 'CAD', estimated: true },
  ],
};

// Build the exported, normalized tier map
export const PRICING_TIERS: Record<string, PriceTier[]> = Object.fromEntries(
  Object.entries(RAW_TIERS).map(([name, tiers]) => [
    name,
    tiers.map((t) => ({ ...t, frequency: normalizeFrequency(t.frequency) })),
  ])
);

// Case/whitespace-insensitive lookup index, built once from PRICING_TIERS
const NORMALIZED_INDEX: Record<string, string> = Object.fromEntries(
  Object.keys(PRICING_TIERS).map((key) => [key.trim().toLowerCase(), key])
);

function normalize(name: string): string {
  return name.trim().toLowerCase();
}

// Matches by name, tolerant of case and extra whitespace (e.g. "apple tv+ " or
// "Apple TV+" both match). Returns null if no known tiers exist for this
// service, in which case the UI falls back to a plain editable price field.
export function getPriceTiers(name: string): PriceTier[] | null {
  const matchedKey = NORMALIZED_INDEX[normalize(name)];
  return matchedKey ? PRICING_TIERS[matchedKey] : null;
}