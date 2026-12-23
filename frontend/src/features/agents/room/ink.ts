// Writing in the room: a small picture that is drawn when its words change.
import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

export const FONT = "'Geist Variable', 'Segoe UI', sans-serif";

export interface Sheet {
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** Draws only when `key` differs from the last one. Returns whether it did. */
  write: (key: string, draw: (pen: CanvasRenderingContext2D) => void) => boolean;
}

/** `width` in the room, `size` of the picture in pixels. */
export function createSheet(width: number, [wide, high]: [number, number]): Sheet {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const pen = canvas.getContext('2d');
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new Mesh(
    new PlaneGeometry(width, (width * high) / wide),
    new MeshBasicMaterial({
      map,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  let last = '';
  return {
    mesh,
    write: (key, draw) => {
      if (key === last || !pen) return false;
      last = key;
      pen.clearRect(0, 0, wide, high);
      pen.textAlign = 'left';
      pen.textBaseline = 'alphabetic';
      draw(pen);
      map.needsUpdate = true;
      return true;
    },
  };
}
