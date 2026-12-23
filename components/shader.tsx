// One moving picture drawn by the phone's graphics chip (expo-gl), never a web page. It is drawn at half the size and enlarged, sixty times a
// second at most, and stops off screen, in the background, and when motion is off (chosen here, asked by the phone, or battery saver).
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { AppState, PixelRatio, StyleSheet, View, type ViewStyle } from "react-native";
import { usePrefs } from "@/lib/prefs";

export type GL = ExpoWebGLRenderingContext;
type At = (name: string) => WebGLUniformLocation | null;
const vertex = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
/** For the owner of the app: images drawn since the last reading. */
export const drawn = { frames: 0 };

function compile(gl: GL, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source); gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

const contexts = () => (globalThis as unknown as { __EXGLContexts?: Record<string, GL> }).__EXGLContexts;
/** The drawing surface. Expo's own GLView throws, and takes the whole app down, when its surface is gone before it was ready: a page left at once,
 *  or the app opening again on another tab. Here nothing is drawn then; the surface says it is ready again when the page comes back. */
function Surface({ style, onReady }: { style: ViewStyle; onReady: (gl: GL) => void }) {
  const made = useRef<string[]>([]), Native = GLView.NativeView as ComponentType<{ style: ViewStyle; onSurfaceCreate: (event: { nativeEvent: { exglCtxId: number } }) => void }>;
  useEffect(() => { const mine = made.current; return () => { const all = contexts(); if (all) for (const id of mine) delete all[id]; }; }, []);
  return <Native style={style} onSurfaceCreate={({ nativeEvent }) => { const id = String(nativeEvent.exglCtxId), gl = contexts()?.[id]; if (gl) { made.current.push(id); onReady(gl); } }} />;
}

/** Fills its parent. `feed` runs before each image and gives true while something still changes; `version` asks for a new image when all is still.
 *  The shader receives u_resolution, u_time and u_dpr (device pixels of the drawing per point). */
export function Shader({ fragment, feed, version, active = true, shrink = 2, onFail }: { fragment: string; feed: (gl: GL, at: At, now: number) => boolean | void; version?: unknown; active?: boolean; shrink?: number; onFail?: () => void }) {
  const { motion } = usePrefs();
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [front, setFront] = useState(AppState.currentState !== "background");
  const [failed, setFailed] = useState(false);
  const feeding = useRef(feed), paint = useRef<(() => boolean) | null>(null), time = useRef(6), frame = useRef(0);
  feeding.current = feed;
  useEffect(() => { const app = AppState.addEventListener("change", (state) => setFront(state === "active")); return () => app.remove(); }, []);
  // Goes up with each new surface: the phone gives another one when the page comes back, and a still picture must be drawn again.
  const [ready, setReady] = useState(0);
  const run = active && front && ready > 0;
  useEffect(() => {
    if (!run) return;
    let last = 0, odd = false;
    const step = (now: number) => {
      // "calm": half the images, half the speed.
      odd = !odd;
      if (motion === "calm" && odd) { frame.current = requestAnimationFrame(step); return; }
      if (motion !== "off") time.current += last ? Math.min((now - last) / 1000, 0.1) * (motion === "calm" ? 0.5 : 1) : 0;
      last = now;
      const goes = paint.current?.() ?? false;
      if (goes || motion !== "off") frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [run, ready, motion, version, box]);

  function start(gl: GL) {
    try {
      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex)); gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program); gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const place = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
      const places = new Map<string, WebGLUniformLocation | null>();
      const at: At = (name) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name)!; };
      gl.uniform1f(at("u_dpr"), Math.max(1, PixelRatio.get()) / shrink);
      gl.clearColor(0, 0, 0, 0);
      paint.current = () => {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform2f(at("u_resolution"), gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.uniform1f(at("u_time"), time.current);
        const goes = feeding.current(gl, at, Date.now()) === true;
        gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.endFrameEXP();
        drawn.frames++;
        return goes;
      };
      setReady((value) => value + 1);
    } catch { setFailed(true); onFail?.(); }
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={({ nativeEvent: { layout } }) => setBox((before) => (before?.width === layout.width && before.height === layout.height ? before : { width: layout.width, height: layout.height }))}>
      {box && box.width > 0 && box.height > 0 && !failed && <Surface key={`${Math.round(box.width)}x${Math.round(box.height)}`} style={{ position: "absolute", left: 0, top: 0, width: box.width / shrink, height: box.height / shrink, transformOrigin: "0% 0%", transform: [{ scale: shrink }] }} onReady={start} />}
    </View>
  );
}
