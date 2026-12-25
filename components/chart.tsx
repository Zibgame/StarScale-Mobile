// The curve of the first screen and of Insights: a ribbon of light, like on the site, that a finger can follow.
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { PanResponder, StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Shader, type GL } from "@/components/shader";
import { calmed, monotone } from "@/lib/curve";
import { font, usePrefs } from "@/lib/prefs";

const SAMPLES = 256;
// From apps/web/src/components/insights/ribbon-shader.ts, for one curve on the night stage. Row 0 is the curve before, row 1 the curve now:
// a new period flows from one to the other. Red and green place the crest, blue and alpha the softer body under it.
const fragment = `
precision highp float;
uniform vec2 u_resolution; uniform float u_dpr; uniform float u_time; uniform float u_mix; uniform float u_end; uniform float u_flash;
uniform sampler2D u_data; uniform vec3 u_tone; uniform vec3 u_lit;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec2 pair(vec4 s) { return vec2(s.r * 65280.0 + s.g * 255.0, s.b * 65280.0 + s.a * 255.0) / 65535.0; }
vec2 row(float x, float v) {
  float p = clamp(x, 0.0, 1.0) * ${SAMPLES - 1}.0; float i = floor(p);
  return mix(pair(texture2D(u_data, vec2((i + 0.5) / ${SAMPLES}.0, v))), pair(texture2D(u_data, vec2((min(i + 1.0, ${SAMPLES - 1}.0) + 0.5) / ${SAMPLES}.0, v))), p - i);
}
vec2 at(float x) { return mix(row(x, 0.25), row(x, 0.75), u_mix); }
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float x = min(uv.x, u_end);
  float dx = 1.5 / u_resolution.x;
  vec2 here = at(x);
  float slope = clamp((at(x + dx).x - at(x - dx).x) * u_resolution.y / (2.0 * dx * u_resolution.x), -2.5, 2.5);
  float d = (uv.y - here.x) * u_resolution.y / sqrt(1.0 + slope * slope);
  float db = (uv.y - here.y) * u_resolution.y;
  float depth = clamp(-db / (u_resolution.y * 0.85), 0.0, 1.0);
  float bands = 0.78 + 0.22 * sin(uv.x * 9.0 + uv.y * 5.0 - u_time * 0.6 + noise(uv * 3.0 + u_time * 0.09) * 3.2);
  float under = 1.0 - smoothstep(-1.0 * u_dpr, 3.0 * u_dpr, d);
  float vein = exp(-max(-db, 0.0) / (52.0 * u_dpr)) * bands;
  float a = under * (0.2 + 0.72 * vein) * (1.0 - 0.62 * depth);
  vec3 fill = mix(u_tone, u_tone * 0.2, smoothstep(0.0, 0.6, depth));
  fill = mix(fill, u_lit, vein * 0.28);
  a = clamp(a * (1.0 + (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.24), 0.0, 1.0);
  vec4 color = vec4(fill * a, a);
  float travel = 0.7 + 0.3 * sin(uv.x * 6.0 - u_time * 1.1);
  float core = exp(-(d * d) / (3.4 * u_dpr * u_dpr));
  float halo = exp(-abs(d) / (mix(9.0, 20.0, u_flash) * u_dpr)) * mix(0.42, 0.9, u_flash) * travel;
  float crest = clamp(core + halo * (1.0 - core), 0.0, 1.0);
  color = color * (1.0 - crest) + vec4(mix(u_lit, vec3(1.0), 0.35 * core + 0.4 * u_flash * halo) * crest, crest);
  // Nothing is drawn after now; the sides fade.
  float side = smoothstep(0.0, 0.03, uv.x) * (u_end < 0.999 ? 1.0 - smoothstep(u_end - 0.004, u_end + 0.004, uv.x) : smoothstep(1.0, 0.97, uv.x));
  gl_FragColor = color * side;
}`;

export type Point = { /** Said when the finger is on it. */ label: string; value: number };
const LOW = 0.07, HIGH = 0.85;
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];

/** `end`: how far along the period now is, from 0 to 1. `beat`: a number that goes up when something good arrived: the curve lights up. */
export function Chart({ points, before, end = 1, height, width, tone, lit, active, marks, peak, beat = 0, onPoint, name }: {
  points: Point[]; before?: number[] | null; end?: number; height: number; width: number; tone: string; lit: string; active: boolean; /** Words under the curve, left to right. */ marks: string[]; /** Said over the highest point. */ peak?: string;
  beat?: number; onPoint: (index: number | null) => void; name: string;
}) {
  const { motion, buzz } = usePrefs();
  const values = useMemo(() => points.map((one) => one.value), [points]);
  const { samples, place, line, ghost, top } = useMemo(() => {
    // The scale is that of the drawn line, so the crest uses the whole height. It starts at zero: a small change stays small.
    const soft = calmed(values), earlier = before && before.length > 1 ? calmed(before) : [];
    const low = Math.min(0, ...soft, ...earlier), high = Math.max(...soft, ...earlier, low + 1), scale = (value: number) => LOW + ((value - low) / (high - low)) * (HIGH - LOW);
    const curve = monotone(soft), last = Math.max(1, values.length - 1), at = (x: number) => scale(curve(Math.min(1, x / end) * last));
    const samples = Array.from({ length: SAMPLES }, (_, index) => at(index / (SAMPLES - 1)));
    const draw = (of: (x: number) => number, to: number) => { let path = ""; for (let step = 0; step <= 120; step++) { const x = (step / 120) * to; path += `${step ? "L" : "M"}${(x * width).toFixed(1)} ${((1 - of(x)) * height).toFixed(1)}`; } return path; };
    const old = earlier.length ? monotone(earlier) : null;
    const best = values.reduce((most, value, index) => (value > values[most]! ? index : most), 0);
    return { samples, place: at, line: draw(at, end), ghost: old ? draw((x) => scale(old(x * (before!.length - 1))), 1) : null, top: { x: (best / last) * end, value: values[best] ?? 0 } };
  }, [values, before, end, width, height]);

  // The picture: from the curve shown before to the new one.
  const pixels = useRef(new Uint8Array(SAMPLES * 2 * 4)), from = useRef<number[]>(Array.from({ length: SAMPLES }, () => LOW)), to = useRef(samples), began = useRef(0), texture = useRef<{ gl: GL; made: WebGLTexture | null } | null>(null), stale = useRef(true), flash = useRef(0);
  const long = motion === "off" ? 1 : motion === "calm" ? 500 : 900;
  const [settled, setSettled] = useState(false);
  // The light changes with the curve: from that of the figure before to that of this one.
  const shade = useRef({ from: [...rgb(tone), ...rgb(lit)], to: [...rgb(tone), ...rgb(lit)] });
  useEffect(() => {
    const part = Math.min(1, (Date.now() - began.current) / long), eased = 1 - (1 - part) ** 3;
    if (began.current) {
      from.current = from.current.map((value, index) => value + (to.current[index]! - value) * eased);
      shade.current.from = shade.current.from.map((value, index) => value + (shade.current.to[index]! - value) * eased);
    }
    shade.current.to = [...rgb(tone), ...rgb(lit)];
    to.current = samples; began.current = Date.now(); stale.current = true;
    setSettled(false);
    const timer = setTimeout(() => setSettled(true), long);
    return () => clearTimeout(timer);
  }, [samples, long, tone, lit]);
  useEffect(() => { if (beat) flash.current = Date.now(); }, [beat]);
  const feed = (gl: GL, at: (name: string) => WebGLUniformLocation | null, now: number) => {
    if (texture.current?.gl !== gl) {
      const made = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, made);
      for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
      gl.uniform1i(at("u_data"), 0); texture.current = { gl, made }; stale.current = true;
    }
    if (stale.current) {
      stale.current = false;
      [from.current, to.current].forEach((curve, row) => curve.forEach((value, index) => {
        let sum = 0; for (let k = -6; k <= 6; k++) sum += curve[Math.min(SAMPLES - 1, Math.max(0, index + k * 2))]!;
        const crest = Math.round(Math.min(1, Math.max(0, value)) * 65535), body = Math.round(Math.min(1, Math.max(0, sum / 13)) * 65535), spot = (row * SAMPLES + index) * 4;
        pixels.current[spot] = crest >> 8; pixels.current[spot + 1] = crest & 255; pixels.current[spot + 2] = body >> 8; pixels.current[spot + 3] = body & 255;
      }));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SAMPLES, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels.current);
    }
    const part = Math.min(1, (now - began.current) / long), glow = Math.max(0, 1 - (now - flash.current) / 1600);
    gl.uniform1f(at("u_mix"), 1 - (1 - part) ** 3); gl.uniform1f(at("u_end"), end); gl.uniform1f(at("u_flash"), glow * glow);
    const [a, b, c, d, e, f] = shade.current.from.map((value, index) => value + (shade.current.to[index]! - value) * (1 - (1 - part) ** 3)) as [number, number, number, number, number, number];
    gl.uniform3f(at("u_tone"), a, b, c); gl.uniform3f(at("u_lit"), d, e, f);
    return part < 1 || glow > 0;
  };

  // The finger: the page still scrolls when it goes up or down.
  const [index, setIndex] = useState<number | null>(null);
  const now = useRef({ width, end, count: points.length, index }), tell = useRef(onPoint), feel = useRef(buzz);
  now.current = { width, end, count: points.length, index }; tell.current = onPoint; feel.current = buzz;
  const left = useRef(0), zone = useRef<ComponentRef<typeof View>>(null);
  const hands = useMemo(() => {
    const follow = (page: number | null) => {
      const { width, end, count, index } = now.current;
      const next = page === null || !count ? null : Math.min(count - 1, Math.max(0, Math.round(((page - left.current) / width / end) * Math.max(1, count - 1))));
      if (next === index) return;
      now.current.index = next; setIndex(next); tell.current(next);
      if (next !== null) feel.current("tick");
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, move) => Math.abs(move.dx) > Math.abs(move.dy),
      onPanResponderTerminationRequest: (_, move) => Math.abs(move.dy) > Math.abs(move.dx) * 1.2 && Math.abs(move.dy) > 8,
      onPanResponderGrant: (event) => follow(event.nativeEvent.pageX), onPanResponderMove: (event) => follow(event.nativeEvent.pageX),
      onPanResponderRelease: () => follow(null), onPanResponderTerminate: () => follow(null),
    });
  }, []);
  const last = Math.max(1, points.length - 1), x = index === null ? end : (index / last) * end, y = place(x);

  const ring = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(ring); ring.value = 0;
    if (motion !== "off" && active) ring.value = withRepeat(withTiming(1, { duration: motion === "calm" ? 3200 : 1900, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(ring);
  }, [motion, active, ring]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - ring.value), transform: [{ scale: 0.5 + ring.value * 1.7 }] }));
  const shown = useSharedValue(0);
  useEffect(() => { shown.value = settled ? withTiming(1, { duration: motion === "off" ? 0 : 260 }) : 0; }, [settled, motion, shown]);
  const steady = useAnimatedStyle(() => ({ opacity: shown.value }));
  const flat = top.value <= 0;

  return (
    <View>
      <View ref={zone} style={{ width, height }} onLayout={() => zone.current?.measureInWindow((at: number) => { left.current = at; })} accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ text: index === null ? undefined : points[index]?.label }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => { const next = Math.min(last, Math.max(0, (index ?? last) + (nativeEvent.actionName === "increment" ? 1 : -1))); setIndex(next); onPoint(next); }} {...hands.panHandlers}>
        <Shader fragment={fragment} feed={feed} active={active} version={`${tone}${lit}${beat}${settled}${width}`} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, steady]}>
          <Svg width={width} height={height}>
            {ghost && <Path d={ghost} fill="none" stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={1.2} strokeDasharray="3 5" />}
            <Path d={line} fill="none" stroke="#FFFFFF" strokeOpacity={0.92} strokeWidth={1.6} strokeLinejoin="round" />
            {index !== null && <Path d={`M${x * width} 0V${height}`} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1} />}
          </Svg>
          {index === null && !flat && peak && top.x < 0.98 && top.x > 0.02 && <Text style={{ position: "absolute", top: (1 - place(top.x)) * height - 20, left: Math.min(width - 90, Math.max(6, top.x * width - 45)), width: 90, textAlign: "center", color: "rgba(255,255,255,.82)", fontFamily: font.bold, fontSize: 12 }}>{peak}</Text>}
          <View style={{ position: "absolute", left: Math.min(width - 6, Math.max(6, x * width)) - 14, top: (1 - y) * height - 14, width: 28, height: 28, alignItems: "center", justifyContent: "center" }}>
            {index === null && <Animated.View style={[{ position: "absolute", width: 28, height: 28, borderRadius: 14, backgroundColor: lit }, halo]} />}
            <View style={{ width: index === null ? 9 : 13, height: index === null ? 9 : 13, borderRadius: 7, backgroundColor: "#FFFFFF" }} />
          </View>
        </Animated.View>
      </View>
      <View pointerEvents="none" style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 6 }}>{marks.map((mark, at) => <Text key={at} style={{ color: "rgba(255,255,255,.62)", fontFamily: font.medium, fontSize: 12 }}>{mark}</Text>)}</View>
    </View>
  );
}

/** A small curve in a tile. */
export function Spark({ values, color, width, height = 30 }: { values: number[]; color: string; width: number; height?: number }) {
  const path = useMemo(() => {
    if (values.length < 2) return null;
    const soft = calmed(values), low = Math.min(...soft), span = Math.max(...soft) - low || 1, at = monotone(soft);
    let line = "";
    for (let step = 0; step <= 40; step++) line += `${step ? "L" : "M"}${((step / 40) * width).toFixed(1)} ${(height - 3 - ((at((step / 40) * (soft.length - 1)) - low) / span) * (height - 7)).toFixed(1)}`;
    return line;
  }, [values, width, height]);
  if (!path) return <View style={{ height }} />;
  return <Animated.View entering={FadeIn.duration(400)}><Svg width={width} height={height}><Path d={`${path}L${width} ${height}L0 ${height}Z`} fill={color} opacity={0.14} /><Path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" /></Svg></Animated.View>;
}
