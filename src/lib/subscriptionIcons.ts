// Maps subscription names to real brand icons (MaterialCommunityIcons glyph name + brand color).
// Matching is done by checking if the subscription name contains any of the given keywords
// (case-insensitive), so "Netflix" and "netflix premium" both match the same entry.
// Anything with no match falls back to a colored initial-letter square in the UI.

type IconMatch = {
  keywords: string[];
  icon: string; // MaterialCommunityIcons glyph name
  color: string; // brand color for the icon background
};

const ICON_MATCHES: IconMatch[] = [
  { keywords: ['netflix'], icon: 'netflix', color: '#E50914' },
  { keywords: ['spotify'], icon: 'spotify', color: '#1DB954' },
  { keywords: ['amazon', 'prime'], icon: 'amazon', color: '#232F3E' },
  { keywords: ['xbox'], icon: 'microsoft-xbox', color: '#107C10' },
  { keywords: ['playstation', 'ps plus', 'ps+'], icon: 'sony-playstation', color: '#003791' },
  { keywords: ['apple music', 'apple tv', 'icloud', 'apple one'], icon: 'apple', color: '#000000' },
  { keywords: ['youtube'], icon: 'youtube', color: '#FF0000' },
  { keywords: ['microsoft 365', 'office 365', 'onedrive'], icon: 'microsoft', color: '#00A4EF' },
  { keywords: ['adobe'], icon: 'adobe', color: '#FF0000' },
  { keywords: ['disney'], icon: 'star-four-points', color: '#113CCF' }, // no official Disney glyph in MCI
  { keywords: ['google', 'youtube premium'], icon: 'google', color: '#4285F4' },
  { keywords: ['dropbox'], icon: 'dropbox', color: '#0061FF' },
  { keywords: ['steam'], icon: 'steam', color: '#171A21' },
  { keywords: ['github'], icon: 'github', color: '#181717' },
  { keywords: ['slack'], icon: 'slack', color: '#4A154B' },
  { keywords: ['twitch'], icon: 'twitch', color: '#9146FF' },
];

export function getSubscriptionIcon(name: string): { icon: string; color: string } | null {
  const lower = name.toLowerCase();
  for (const entry of ICON_MATCHES) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return { icon: entry.icon, color: entry.color };
    }
  }
  return null;
}

// Some brands' favicons aren't centered/square in their source image, so no resize
// mode renders them well -- Costco's logo is a wide wordmark that crops badly either
// way. For these specific known cases, skip the favicon fetch entirely and force the
// colored-initial fallback using the real brand color instead of a generic category color.
const LOGO_OVERRIDES: Record<string, string> = {
  costco: '#E31837', // Costco red
};

export function getLogoOverrideColor(name: string): string | null {
  const lower = name.toLowerCase();
  for (const key in LOGO_OVERRIDES) {
    if (lower.includes(key)) return LOGO_OVERRIDES[key];
  }
  return null;
}

// Locally bundled logo images, for brands where neither the favicon nor a colored
// initial looks good. These take top priority over everything else -- no network
// fetch, no cropping surprises, just a real asset shipped with the app.
// A require()'d static image resolves to a numeric asset ID in React Native, hence `number`.
const LOCAL_LOGOS: Record<string, number> = {
  costco: require('../../assets/images/brandLogos/costco.png'),
};

export function getLocalLogoAsset(name: string): number | null {
  const lower = name.toLowerCase();
  for (const key in LOCAL_LOGOS) {
    if (lower.includes(key)) return LOCAL_LOGOS[key];
  }
  return null;
}