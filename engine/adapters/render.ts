/** Contrato con el render. El motor no sabe qué hay al otro lado (Three.js, WebGPU, consola…). */
import type { VisualState } from '../simulation/transform.ts';
export interface RenderAdapter {
  /** Se llama una vez por fotograma con el estado ya interpolado. No debe modificarlo. */
  draw(vehicle: number, state: Readonly<VisualState>): void;
}
export const nullRender: RenderAdapter = { draw() {} };
