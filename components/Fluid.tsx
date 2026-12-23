// The site's slow blue fluid (apps/web/src/components/fluid-shader.ts): the same noise, the same ribbons of light, the same static grain.
import { useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { Shader } from "@/components/shader";

const fragment = `
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_mid;
uniform float u_dpr;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.55;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; }
  return v;
}
void main() {
  float aspect = u_resolution.x / u_resolution.y;
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = u_time * 0.04;
  vec2 q = vec2(fbm(p * 1.3 + vec2(t, 0.0)), fbm(p * 1.3 + vec2(5.2, -t)));
  float field = fbm(p * 1.6 + q * 2.6 + vec2(t * 0.5, 1.7));
  vec3 mid = u_mid;
  vec3 sky = vec3(0.443, 0.725, 1.0);
  vec3 deep = vec3(0.027, 0.059, 0.22);
  vec3 color = mix(deep, mid, smoothstep(0.22, 0.62, field));
  color = mix(color, sky, smoothstep(0.55, 0.86, field) * smoothstep(0.0, 0.8, uv.x));
  color += (hash(floor(gl_FragCoord.xy / u_dpr) + 7.0) - 0.5) * 0.11;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

/** If the graphics path is unavailable the block stays a flat brand blue: the screen is complete without it. */
export function Fluid({ style, active = true, tone = [0.125, 0.278, 0.992] }: { style?: StyleProp<ViewStyle>; active?: boolean; tone?: [number, number, number] }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[{ backgroundColor: "#1B3FE0", overflow: "hidden" }, style]} pointerEvents="none">
      {!failed && <Shader fragment={fragment} active={active} version={tone.join()} onFail={() => setFailed(true)} feed={(gl, at) => { gl.uniform3f(at("u_mid"), ...tone); }} />}
    </View>
  );
}
