/** Hace cumplir la matriz de dependencias del README: cada carpeta solo importa lo permitido. */
import fs from 'node:fs';
import path from 'node:path';
import { ok, test } from '../harness.ts';

const ALLOWED: Record<string, string[]> = {
  physics: ['physics'],
  data: ['data', 'physics'],
  simulation: ['simulation', 'physics', 'data'],
  telemetry: ['telemetry', 'physics'],
  adapters: ['adapters', 'physics', 'simulation'],
};
test('cada carpeta respeta la matriz de dependencias', () => {
  const root = path.resolve('engine'), bad: string[] = [];
  for (const f of fs.readdirSync(root, { recursive: true }) as string[]) {
    const folder = f.split(path.sep)[0]; if (!f.endsWith('.ts') || !ALLOWED[folder]) continue;
    const text = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of text.matchAll(/^(?:import|export)[^'"]*from ['"]([^'"]+)['"]/gm)) {
      const target = m[1].startsWith('.') ? path.relative(root, path.resolve(root, path.dirname(f), m[1])).split(path.sep)[0] : `paquete ${m[1]}`;
      if (!ALLOWED[folder].includes(target)) bad.push(`${f} → ${target}`);
    }
    if (/\b(document|window|THREE|navigator|performance|Math\.random|Date\.now)\b\s*[.(]/.test(text)) bad.push(`${f}: usa el navegador o algo no determinista`);
  }
  ok(!bad.length, bad.join('; '));
});
