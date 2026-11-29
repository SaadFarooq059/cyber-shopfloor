/**
 * Dashed line whose dashes move along the line: shows data flowing. One uniform update per frame, so a whole
 * network of lines is one draw call. Needs `lineDistance` (LineSegments.computeLineDistances()).
 */
import * as THREE from 'three';

export function flowMaterial(colour: string, opts: { dash?: number; gap?: number; opacity?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      color: { value: new THREE.Color(colour) },
      time: { value: 0 },
      opacity: { value: opts.opacity ?? 0.85 },
      dash: { value: opts.dash ?? 0.35 },
      gap: { value: opts.gap ?? 0.45 },
    },
    vertexShader: /* glsl */ `
      attribute float lineDistance;
      varying float vD;
      void main() {
        vD = lineDistance;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float time;
      uniform float opacity;
      uniform float dash;
      uniform float gap;
      varying float vD;
      void main() {
        if (mod(vD - time, dash + gap) > dash) discard;
        gl_FragColor = vec4(color, opacity);
        #include <colorspace_fragment>
      }`,
  });
}

/** Moves the dashes: call once per frame with a time in seconds (scaled for speed). */
export function tickFlow(material: THREE.ShaderMaterial, time: number): void {
  const u = material.uniforms.time;
  if (u) u.value = time;
}
