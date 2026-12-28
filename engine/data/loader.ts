/** Convierte la tabla de firmes en parámetros del núcleo. Los coches los monta `assembly.ts`. */
import type { SurfaceMaterial } from '../physics/types.ts';
import type { SurfaceTable } from './schema.ts';

export const toMaterials = (s: SurfaceTable): SurfaceMaterial[] => s.materials.map(({ name: _name, ...m }) => ({ ...m, wet: 0, air: 22, snow: 0 }));
