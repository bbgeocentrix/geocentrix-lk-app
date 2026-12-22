export type IconName =
  | "home"
  | "tv"
  | "radio"
  | "film"
  | "news"
  | "weather"
  | "store"
  | "menu"
  | "user"
  | "settings"
  | "info"
  | "globe"
  | "external"
  | "back"
  | "close"
  | "refresh"
  | "chevron"
  | "bell"
  | "shield"
  | "trash"
  | "check"
  | "link"
  | "play"
  | "search"
  | "spark"
  | "download";

export type SectionId =
  | "home"
  | "tv"
  | "radio"
  | "movies"
  | "teledrama"
  | "news"
  | "weather"
  | "store"
  | "settings";

export type SiteSection = {
  id: SectionId;
  label: string;
  shortLabel: string;
  path: string;
  icon: IconName;
};

export const SITE_ORIGIN = "https://geocentrix-lk.up.railway.app";

export const SITE_SECTIONS: SiteSection[] = [
  { id: "home", label: "Home", shortLabel: "Home", path: "/index.html", icon: "home" },
  { id: "tv", label: "Live TV", shortLabel: "Live TV", path: "/tv.html", icon: "tv" },
  { id: "radio", label: "FM Radio", shortLabel: "FM Radio", path: "/radio.html", icon: "radio" },
  { id: "movies", label: "Movies & TV Shows", shortLabel: "Movies", path: "/movies.html", icon: "film" },
  { id: "teledrama", label: "Teledrama", shortLabel: "Teledrama", path: "/teledrama.html", icon: "play" },
  { id: "news", label: "News", shortLabel: "News", path: "/news.html", icon: "news" },
  { id: "weather", label: "Weather", shortLabel: "Weather", path: "/weather.html", icon: "weather" },
  { id: "store", label: "Store", shortLabel: "Store", path: "/appstore.html", icon: "store" },
  { id: "settings", label: "Website settings", shortLabel: "Settings", path: "/set.html", icon: "settings" },
];

export const SOCIAL_LINKS = [
  { label: "Official website", value: SITE_ORIGIN, url: SITE_ORIGIN, icon: "globe" as const },
  { label: "Telegram channel", value: "@geocentrix_lk", url: "https://t.me/geocentrix_lk", icon: "link" as const },
  { label: "Discord server", value: "GEOCENTRIX-LK", url: "https://discord.gg/F8ajDf9k86", icon: "link" as const },
  { label: "TikTok", value: "@bb_geocentrix_owner", url: "https://www.tiktok.com/@bb_geocentrix_owner", icon: "link" as const },
  { label: "YouTube", value: "@bb_geocentrix_owner", url: "https://www.youtube.com/@bb_geocentrix_owner", icon: "link" as const },
  { label: "Instagram", value: "@bb_geocentrix_owner_", url: "https://www.instagram.com/bb_geocentrix_owner_", icon: "link" as const },
  { label: "Kick", value: "@bb_geocentrix_owner", url: "https://kick.com/bb_geocentrix_owner", icon: "link" as const },
  { label: "Twitch", value: "@bb_geocentrix_owner", url: "https://www.twitch.tv/bb_geocentrix_owner", icon: "link" as const },
  { label: "Threads", value: "@bb_geocentrix_owner", url: "https://www.threads.net/@bb_geocentrix_owner", icon: "link" as const },
];

export const RESOURCE_SYSTEMS = [
  "IPTV-org", "Radio Garden", "TMDB", "Archive.org", "TVMaze", "Jikan Anime", "YouTube",
  "PeerTube", "Wikimedia Commons", "NASA", "NOAA Space Weather", "OpenAlex Research Graph",
  "Windy", "Google", "Zoom Earth", "GitHub", "Railway", "F-Droid",
];

export const AI_HELPERS = ["ChatGPT", "Claude", "Grok", "Manus", "DeepSeek", "Gemini", "Lumo", "Meta AI"];
export const CONTRIBUTORS = ["Local Lion Gaming", "Story Mix LK", "Flame Community", "Flame Gaming"];
export const PARTNERS = ["Flame Gaming", "Story Mix LK", "Local Lion Gaming", "Saviya G", "Devil Man", "Pyro Streaming", "Senuwa G"];

export const APP_VERSION = "1.5.0";
