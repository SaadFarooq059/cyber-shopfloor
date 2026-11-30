/**
 * A tiny store for the 3D camera's position, so the mini-map can follow the camera without re-rendering the whole
 * factory page several times a second.
 */
export type CameraState = { target: [number, number]; position: [number, number]; azimuth: number } | null;

export function createCameraStore() {
  let state: CameraState = null;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set: (next: CameraState) => {
      state = next;
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}
export type CameraStore = ReturnType<typeof createCameraStore>;
