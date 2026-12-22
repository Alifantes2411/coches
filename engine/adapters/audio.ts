/** Contrato con el audio: solo recibe magnitudes físicas. */
export interface AudioFrame { rpm: number; load: number; slip: number; surface: number; speed: number } // rpm, 0..1, 1 = límite, índice, m/s
export interface AudioAdapter { update(vehicle: number, frame: Readonly<AudioFrame>): void }
export const nullAudio: AudioAdapter = { update() {} };
