import Svg, { Path } from "react-native-svg";

// One hand: 24 points, a 1.8 line, square joints.
const shapes = {
  today: "M3 17.5 9 11l4 4 8-9.5M21 5.5v5M21 5.5h-5",
  orders: "M4 8 12 4l8 4v8.5L12 21l-8-4.5zM4 8l8 4.5L20 8M12 12.500V21",
  create: "M12 5v14M5 12h14",
  flows: "M4 4h6v6H4zM14 14h6v6h-6zM10 7h4.500a2.500 2.500 0 0 1 2.500 2.500V14",
  insights: "M4 20V11M9.500 20V4M15 20v-6M20.500 20V8",
  ideas: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300 20.500 20.500",
  sheets: "M4 4h16v16H4zM4 9.500h16M4 15h16M10 9.500V20",
  library: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  files: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  photos: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.500 9.500h.01",
  cleaner: "M5 19 15.500 8.500M14 4l1 2.500L17.500 8 15 9l-1 2.500M19 13l.700 1.800L21.500 15.500l-1.800.700L19 18",
  billing: "M3 6h18v12H3zM3 10.500h18M6.500 14.500h4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M14 4.500v5M6 14.500v5",
  bell: "M12 3a6 6 0 0 0-6 6v4l-2 3.500h16L18 13V9a6 6 0 0 0-6-6zM10 20h4",
  back: "M20 12H4M11 5l-7 7 7 7", next: "M9 5l7 7-7 7", down: "M5 9l7 7 7-7", up: "M5 15l7-7 7 7", check: "M4.500 12.500 10 18 20 6.500", close: "M5 5l14 14M19 5 5 19",
  look: "M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  sound: "M4 9.500h4L13 5v14l-5-4.500H4zM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11", phone: "M7 3h10v18H7zM11 17.500h2", spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z", touch: "M12 11V5.500a1.750 1.750 0 0 1 3.500 0V13l3 .800V17l-2 4h-6L6 14.500l2-1.300 4 3.300",
  play: "M7 4.500v15l12-7.500z", star: "M12 3.500l2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.800z", bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5", clock: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2.500", moon: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
} as const;
export type IconName = keyof typeof shapes;
export function Icon({ name, color, size = 24, fill }: { name: IconName; color: string; size?: number; fill?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={shapes[name]} fill={fill ? color : "none"} stroke={color} strokeWidth={name === "more" ? 3.2 : 1.8} strokeLinejoin="miter" strokeLinecap={name === "more" ? "round" : "square"} /></Svg>;
}
