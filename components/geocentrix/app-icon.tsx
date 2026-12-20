import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";

import type { IconName } from "@/components/geocentrix/catalog";

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function AppIcon({ name, size = 20, color = "#6EA0FF", strokeWidth = 1.8 }: Props) {
  const common = { stroke: color, strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const paths: Record<IconName, string> = {
    home: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9.5 20v-6h5v6",
    tv: "M4 6h16v12H4zM8 21h8M9 3l3 3 3-3",
    radio: "M4 8h16v12H4zM5 5l14 3M8 12h.01M12 12h.01M16 12h.01M8 16h8",
    film: "M4 4h16v16H4zM4 8h16M4 16h16M8 4v4m8-4v4m-8 8v4m8-4v4",
    news: "M4 5h16v15H4zM8 9h8M8 12h8M8 15h5",
    weather: "M7 18h10a4 4 0 0 0 0-8 5 5 0 0 0-9.7-1.4A3.7 3.7 0 0 0 7 18zM12 3v2M4.9 5.9l1.4 1.4M19.1 5.9l-1.4 1.4",
    store: "M4 9h16l-1.5-5h-13zM6 9v11h12V9M9 20v-6h6v6M4 9a2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0 2 2 0 0 0 4 0",
    menu: "M4 6h16M4 12h16M4 18h16",
    user: "M20 21a8 8 0 0 0-16 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.3l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.5-.9c-.5 0-1 .2-1.4.6l-.1.1-3-1.7.1-.2a1.7 1.7 0 0 0-.3-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 .9-1.5c0-.5-.2-1-.6-1.4l-.1-.1 1.7-3 .2.1a1.7 1.7 0 0 0 1.8-.3l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.5.9c.5 0 1-.2 1.4-.6l.1-.1 3 1.7-.1.2a1.7 1.7 0 0 0 .3 1.8l.1.1v3.4z",
    info: "M12 11v6M12 7h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18",
    external: "M14 4h6v6M20 4l-9 9M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6",
    back: "M19 12H5M12 19l-7-7 7-7",
    close: "M18 6 6 18M6 6l12 12",
    refresh: "M20 7v5h-5M4 17v-5h5M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2",
    chevron: "m9 18 6-6-6-6",
    bell: "M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
    shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4",
    trash: "M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3",
    check: "m5 12 4 4L19 6",
    link: "M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7",
    play: "m8 5 11 7-11 7z",
    search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
    spark: "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z",
    download: "M12 3v12m0 0 5-5m-5 5-5-5M5 20h14",
  };
  const lines: Record<IconName, [number, number, number, number][]> = {
    home: [], tv: [], radio: [], film: [], news: [], weather: [], store: [], menu: [], user: [], settings: [], info: [], globe: [], external: [], back: [], close: [], refresh: [], chevron: [], bell: [], shield: [], trash: [], check: [], link: [], play: [], search: [], spark: [], download: [],
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityRole="image">
      <Path d={paths[name]} {...common} />
      {name === "radio" ? <Circle cx="8" cy="12" r="0.7" fill={color} /> : null}
      {name === "weather" ? <Circle cx="18" cy="5" r="2.5" fill="none" stroke={color} strokeWidth={strokeWidth} /> : null}
      {lines[name].map(([x1, y1, x2, y2], index) => <Line key={index} x1={x1} y1={y1} x2={x2} y2={y2} {...common} />)}
      {name === "tv" ? <Rect x="4" y="6" width="16" height="12" rx="2" {...common} /> : null}
      {name === "film" ? <Rect x="4" y="4" width="16" height="16" rx="2" {...common} /> : null}
      {name === "news" ? <Rect x="4" y="5" width="16" height="15" rx="2" {...common} /> : null}
      {name === "radio" ? <Rect x="4" y="8" width="16" height="12" rx="2" {...common} /> : null}
      {name === "store" ? <Polyline points="4,9 20,9" {...common} /> : null}
      {name === "user" ? <Circle cx="12" cy="8" r="4" {...common} /> : null}
    </Svg>
  );
}
