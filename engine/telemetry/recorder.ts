/** Grabador en anillo sobre un único Float32Array: grabar un tick no reserva memoria. */
import type { Vehicle } from '../physics/vehicle.ts';
import { CHANNELS, type Channel } from './channels.ts';

export class Recorder {
  readonly stride: number;
  private readonly data: Float32Array; private head = 0; private filled = 0;
  private readonly index: Map<string, number>;

  constructor(readonly capacity: number, readonly channels: Channel[] = CHANNELS) {
    this.stride = channels.length + 1;
    this.data = new Float32Array(capacity * this.stride);
    this.index = new Map([['time', 0], ...channels.map((c, i): [string, number] => [c.name, i + 1])]);
  }
  get length(): number { return this.filled; }
  record(v: Vehicle, time: number): void {
    const o = this.head * this.stride;
    this.data[o] = time;
    for (let i = 0; i < this.channels.length; i++) this.data[o + 1 + i] = this.channels[i].read(v);
    this.head = (this.head + 1) % this.capacity; this.filled = Math.min(this.filled + 1, this.capacity);
  }
  /** Valor de un canal en la muestra `i` (0 = la más antigua). */
  get(i: number, channel: string): number {
    const c = this.index.get(channel);
    if (c === undefined) throw new Error(`Canal desconocido: ${channel}`);
    return this.data[((this.head - this.filled + i + this.capacity) % this.capacity) * this.stride + c];
  }
  last(channel: string): number { return this.get(this.filled - 1, channel); }
  clear(): void { this.head = this.filled = 0; }
}
