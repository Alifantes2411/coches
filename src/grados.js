// Grados de las piezas: qué se puede montar en cada categoría y cuándo. Vale para ti y para los rivales. Sin dependencias gráficas.
export const GRADES = ['', 'Calle', 'Deportiva', 'Competición', 'Carreras', 'Prototipo'];
const IN = [, ['Clutch_Sport'],
  ['ECU_Remap_Stage1', 'Turbo_Kit_LowBoost', 'Diff_Helical_Torsen', 'Tire_Sport_Street', 'Susp_Rally_Gravel', 'Tire_Rally_Gravel', 'AirFilter_Carbon', 'Camshaft_Sport', 'Intercooler_Sport', 'Inverter_Sport'],
  ['Exhaust_Titanium', 'Weight_Reduction_Stage2', 'Gearbox_6MT_CloseRatio', 'Diff_Clutch_1_5Way', 'Susp_Coilover_Track', 'Brakes_BigBrake_4Piston', 'Internals_Forged', 'Supercharger_Kit', 'Turbo_Hybrid', 'Clutch_Race'],
  ['ECU_Standalone_Stage2', 'Weight_Reduction_Stage3', 'Gearbox_DCT_Sport', 'Diff_Clutch_2Way', 'Tire_SemiSlick_Track', 'Internals_Race', 'Camshaft_Race', 'Intercooler_Race', 'Inverter_Race', 'Battery_Race'],
  ['Turbo_Kit_HighBoost', 'Diff_Active_AWD_Rally', 'Tire_Slick_Race', 'Exhaust_Race', 'ECU_Race_Stage3', 'Turbo_Kit_Race', 'Turbo_Hybrid_Race', 'Weight_Reduction_Stage4', 'Gearbox_SEQ_Race', 'Diff_Electronic', 'Susp_Race_3Way', 'Brakes_Carbon_6Piston']], AT = {}; IN.forEach((L, g) => L.forEach(p => { AT[p] = g; }));
/** Grado de una pieza, de 1 a 5. Las de serie son de calle. */
export const gradeOf = part => AT[part] || 1;
/** Los tres grados que se montan en cada categoría: el primero desde que llegas, y los otros al terminar esos torneos en ella. */
export const RISE = { P: [1, 2, 3], T: [2, 3, 4], X: [3, 4, 5] }, NEED = [0, 4, 11];
export const topGrade = cls => RISE[cls]?.[2] || 5;
/** Grado al que se llega con `n` torneos terminados en la categoría. */
export const gradeAt = (cls, n) => RISE[cls][NEED.filter(v => n >= v).length - 1];
/** Torneos de la categoría que pide un grado, o -1 si en ella no se monta. */
export const needFor = (cls, g) => { const i = RISE[cls].findIndex(v => v >= g); return i < 0 ? -1 : NEED[i]; };
/** Las piezas de un grado nuevo no llegan todas a la vez: estas, tantos torneos después de abrirse el grado. Así el coche mejora poco a poco y no de golpe. */
const LATE = {
  Diff_Helical_Torsen: 1, Turbo_Kit_LowBoost: 2, Tire_Sport_Street: 2, Exhaust_Titanium: 1, Diff_Clutch_1_5Way: 1, Brakes_BigBrake_4Piston: 2, Weight_Reduction_Stage2: 4, Susp_Coilover_Track: 6,
  Diff_Clutch_2Way: 1, Tire_SemiSlick_Track: 2, Gearbox_DCT_Sport: 3, Weight_Reduction_Stage3: 5, Diff_Active_AWD_Rally: 1, Turbo_Kit_HighBoost: 2, Tire_Slick_Race: 4,
  Camshaft_Sport: 1, Intercooler_Sport: 2, AirFilter_Carbon: 2, Clutch_Race: 2, Internals_Forged: 3, Turbo_Hybrid: 4, Supercharger_Kit: 5, Camshaft_Race: 1, Intercooler_Race: 2, Inverter_Race: 2, Battery_Race: 4, Internals_Race: 4,
  Exhaust_Race: 1, Brakes_Carbon_6Piston: 1, Diff_Electronic: 2, Susp_Race_3Way: 3, ECU_Race_Stage3: 3, Gearbox_SEQ_Race: 4, Weight_Reduction_Stage4: 5, Turbo_Kit_Race: 6, Turbo_Hybrid_Race: 6,
};
/** Torneos de la categoría que hay que terminar para que te vendan una pieza, o -1 si en ella no se monta. Las de los grados que ya se venden al llegar están desde el primer día. */
export const partNeed = (cls, part) => { const n = needFor(cls, gradeOf(part)); return n > 0 ? n + (LATE[part] || 0) : n; };
