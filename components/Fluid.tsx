// The site's slow blue fluid (apps/web/src/components/fluid-shader.ts) ported to expo-gl: the same noise, the same ribbons of light,
// the same static grain. 30 images a second, paused off screen or in the background, a still image when animations are reduced.
// The lower band is cut into three counters, each its own patch of the fluid in a fully assumed colour, like the site's AutoShip counters.
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, AppState, PixelRatio, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

const vertex = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const fragment = `
precision highp float;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_split;
uniform float u_columns;
uniform vec3 u_t0;
uniform vec3 u_t1;
uniform vec3 u_t2;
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
  vec3 mid = vec3(0.125, 0.278, 0.992);
  vec3 sky = vec3(0.443, 0.725, 1.0);
  vec3 deep = vec3(0.027, 0.059, 0.22);
  float counters = 0.0;
  if (uv.y < u_split && u_columns > 0.5) {
    float cell = floor(uv.x * u_columns);
    vec3 tint = cell < 0.5 ? u_t0 : cell < 1.5 ? u_t1 : u_t2;
    mid = tint; sky = mix(tint, vec3(1.0), 0.5); deep = tint * 0.38;
    counters = 1.0;
  }
  vec3 color = mix(deep, mid, smoothstep(0.22, 0.62, field));
  color = mix(color, sky, smoothstep(0.55, 0.86, field) * mix(smoothstep(0.0, 0.8, uv.x), 1.0, counters));
  // A fine rule between the counters keeps the grid orthogonal.
  float rule = counters * step(abs(fract(uv.x * u_columns) - 0.0), 0.004 * u_columns);
  color = mix(color, vec3(0.04, 0.05, 0.08), rule * 0.55);
  color += (hash(floor(gl_FragCoord.xy / u_dpr) + 7.0) - 0.5) * 0.11;
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

export type Tint = [number, number, number];
type Props = { style?: StyleProp<ViewStyle>; split?: number; tints?: Tint[]; active?: boolean };

function compile(gl: ExpoWebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

export function Fluid({ style, split = 0, tints = [], active = true }: Props) {
  const [reduced, setReduced] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [failed, setFailed] = useState(false);
  const live = useRef({ run: false, still: false });
  live.current = { run: active && foreground && !reduced, still: reduced };
  const props = useRef({ split, tints });
  props.current = { split, tints };

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const app = AppState.addEventListener("change", (state) => setForeground(state === "active"));
    return () => { motion.remove(); app.remove(); };
  }, []);

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  function start(gl: ExpoWebGLRenderingContext) {
    try {
      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      const uniform = (name: string) => gl.getUniformLocation(program, name);
      const begin = Date.now();
      let drawn = false;
      const draw = () => {
        const { split: cut, tints: colors } = props.current;
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform2f(uniform("u_resolution"), gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform1f(uniform("u_time"), live.current.still ? 6 : (Date.now() - begin) / 1000 + 6);
        gl.uniform1f(uniform("u_split"), cut);
        gl.uniform1f(uniform("u_dpr"), Math.max(1, PixelRatio.get()));
        gl.uniform1f(uniform("u_columns"), colors.length);
        ["u_t0", "u_t1", "u_t2"].forEach((name, index) => { const c = colors[index] ?? [0.125, 0.278, 0.992]; gl.uniform3f(uniform(name), c[0], c[1], c[2]); });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.endFrameEXP();
      };
      timer.current = setInterval(() => {
        // A still image is drawn once; a moving one 30 times a second, only while on screen.
        if (live.current.run) { draw(); drawn = true; }
        else if (!drawn) { draw(); drawn = true; }
      }, 33);
    } catch {
      setFailed(true);
    }
  }

  // If the GPU path is unavailable the block stays a flat brand blue: the screen is complete without the shader.
  return (
    <View style={[style, styles.base]} pointerEvents="none">
      {!failed && <GLView style={StyleSheet.absoluteFill} onContextCreate={start} />}
    </View>
  );
}

const styles = StyleSheet.create({ base: { backgroundColor: "#1B3FE0", overflow: "hidden" } });
