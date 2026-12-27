// Grados de las piezas: qué se puede montar en cada categoría y cuándo. Vale para ti y para los rivales. Sin dependencias gráficas.
export const GRADES = ['', 'Calle', 'Deportiva', 'Competición', 'Carreras', 'Prototipo'];
const IN = [, ,
  ['ECU_Remap_Stage1', 'Turbo_Kit_LowBoost', 'Diff_Helical_Torsen', 'Tire_Sport_Street', 'Susp_Rally_Gravel', 'Tire_Rally_Gravel'],
  ['Exhaust_Titanium', 'Weight_Reduction_Stage2', 'Gearbox_6MT_CloseRatio', 'Diff_Clutch_1_5Way', 'Susp_Coilover_Track', 'Brakes_BigBrake_4Piston'],
  ['ECU_Standalone_Stage2', 'Weight_Reduction_Stage3', 'Gearbox_DCT_Sport', 'Diff_Clutch_2Way', 'Tire_SemiSlick_Track'],
  ['Turbo_Kit_HighBoost', 'Diff_Active_AWD_Rally', 'Tire_Slick_Race']], AT = {}; IN.forEach((L, g) => L.forEach(p => { AT[p] = g; }));
/** Grado de una pieza, de 1 a 5. Las de serie son de calle. */
export const gradeOf = part => AT[part] || 1;
/** Los tres grados que se montan en cada categoría: el primero desde que llegas, y los otros al terminar esos torneos en ella. */
export const RISE = { P: [1, 2, 3], T: [2, 3, 4], X: [3, 4, 5] }, NEED = [0, 4, 11];
export const topGrade = cls => RISE[cls]?.[2] || 5;
/** Grado al que se llega con `n` torneos terminados en la categoría. */
export const gradeAt = (cls, n) => RISE[cls][NEED.filter(v => n >= v).length - 1];
/** Torneos de la categoría que pide un grado, o -1 si en ella no se monta. */
export const needFor = (cls, g) => { const i = RISE[cls].findIndex(v => v >= g); return i < 0 ? -1 : NEED[i]; };
