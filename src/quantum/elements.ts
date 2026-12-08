import { Atom, Bond } from '../types/quantum';

export interface ElementInfo {
  z: number;
  symbol: string;
  nameRu: string;
  mass: number;
  covalentRadius: number; // Angstrom (Cordero et al. 2008)
  vdwRadius: number;      // Angstrom (Bondi / Alvarez)
  cpkColor: string;       // Tuned for light academic background clarity
}

const ELEMENTS_LIST: ElementInfo[] = [
  { z: 1, symbol: 'H', nameRu: 'Водород', mass: 1.008, covalentRadius: 0.31, vdwRadius: 1.2, cpkColor: '#E2E8F0' },
  { z: 2, symbol: 'He', nameRu: 'Гелий', mass: 4.0026, covalentRadius: 0.28, vdwRadius: 1.4, cpkColor: '#BAE6FD' },
  { z: 3, symbol: 'Li', nameRu: 'Литий', mass: 6.94, covalentRadius: 1.28, vdwRadius: 1.82, cpkColor: '#A855F7' },
  { z: 4, symbol: 'Be', nameRu: 'Бериллий', mass: 9.0122, covalentRadius: 0.96, vdwRadius: 1.53, cpkColor: '#84CC16' },
  { z: 5, symbol: 'B', nameRu: 'Бор', mass: 10.81, covalentRadius: 0.84, vdwRadius: 1.92, cpkColor: '#F4A261' },
  { z: 6, symbol: 'C', nameRu: 'Углерод', mass: 12.011, covalentRadius: 0.76, vdwRadius: 1.7, cpkColor: '#475569' },
  { z: 7, symbol: 'N', nameRu: 'Азот', mass: 14.007, covalentRadius: 0.71, vdwRadius: 1.55, cpkColor: '#2563EB' },
  { z: 8, symbol: 'O', nameRu: 'Кислород', mass: 15.999, covalentRadius: 0.66, vdwRadius: 1.52, cpkColor: '#DC2626' },
  { z: 9, symbol: 'F', nameRu: 'Фтор', mass: 18.998, covalentRadius: 0.57, vdwRadius: 1.47, cpkColor: '#16A34A' },
  { z: 10, symbol: 'Ne', nameRu: 'Неон', mass: 20.18, covalentRadius: 0.58, vdwRadius: 1.54, cpkColor: '#7DD3FC' },
  { z: 11, symbol: 'Na', nameRu: 'Натрий', mass: 22.99, covalentRadius: 1.66, vdwRadius: 2.27, cpkColor: '#7C3AED' },
  { z: 12, symbol: 'Mg', nameRu: 'Магний', mass: 24.305, covalentRadius: 1.41, vdwRadius: 1.73, cpkColor: '#22C55E' },
  { z: 13, symbol: 'Al', nameRu: 'Алюминий', mass: 26.982, covalentRadius: 1.21, vdwRadius: 1.84, cpkColor: '#94A3B8' },
  { z: 14, symbol: 'Si', nameRu: 'Кремний', mass: 28.085, covalentRadius: 1.11, vdwRadius: 2.1, cpkColor: '#D4A373' },
  { z: 15, symbol: 'P', nameRu: 'Фосфор', mass: 30.974, covalentRadius: 1.07, vdwRadius: 1.8, cpkColor: '#EA580C' },
  { z: 16, symbol: 'S', nameRu: 'Сера', mass: 32.06, covalentRadius: 1.05, vdwRadius: 1.8, cpkColor: '#CA8A04' },
  { z: 17, symbol: 'Cl', nameRu: 'Хлор', mass: 35.45, covalentRadius: 1.02, vdwRadius: 1.75, cpkColor: '#15803D' },
  { z: 18, symbol: 'Ar', nameRu: 'Аргон', mass: 39.948, covalentRadius: 1.06, vdwRadius: 1.88, cpkColor: '#38BDF8' },
  { z: 19, symbol: 'K', nameRu: 'Калий', mass: 39.098, covalentRadius: 2.03, vdwRadius: 2.75, cpkColor: '#6D28D9' },
  { z: 20, symbol: 'Ca', nameRu: 'Кальций', mass: 40.078, covalentRadius: 1.76, vdwRadius: 2.31, cpkColor: '#16A34A' },
  { z: 21, symbol: 'Sc', nameRu: 'Скандий', mass: 44.956, covalentRadius: 1.7, vdwRadius: 2.11, cpkColor: '#CBD5E1' },
  { z: 22, symbol: 'Ti', nameRu: 'Титан', mass: 47.867, covalentRadius: 1.6, vdwRadius: 2.0, cpkColor: '#94A3B8' },
  { z: 23, symbol: 'V', nameRu: 'Ванадий', mass: 50.942, covalentRadius: 1.53, vdwRadius: 2.0, cpkColor: '#64748B' },
  { z: 24, symbol: 'Cr', nameRu: 'Хром', mass: 51.996, covalentRadius: 1.39, vdwRadius: 2.0, cpkColor: '#60A5FA' },
  { z: 25, symbol: 'Mn', nameRu: 'Марганец', mass: 54.938, covalentRadius: 1.39, vdwRadius: 2.0, cpkColor: '#8B5CF6' },
  { z: 26, symbol: 'Fe', nameRu: 'Железо', mass: 55.845, covalentRadius: 1.32, vdwRadius: 2.0, cpkColor: '#C2410C' },
  { z: 27, symbol: 'Co', nameRu: 'Кобальт', mass: 58.933, covalentRadius: 1.26, vdwRadius: 2.0, cpkColor: '#EC4899' },
  { z: 28, symbol: 'Ni', nameRu: 'Никель', mass: 58.693, covalentRadius: 1.24, vdwRadius: 1.63, cpkColor: '#10B981' },
  { z: 29, symbol: 'Cu', nameRu: 'Медь', mass: 63.546, covalentRadius: 1.32, vdwRadius: 1.4, cpkColor: '#B45309' },
  { z: 30, symbol: 'Zn', nameRu: 'Цинк', mass: 65.38, covalentRadius: 1.22, vdwRadius: 1.39, cpkColor: '#6366F1' },
  { z: 31, symbol: 'Ga', nameRu: 'Галлий', mass: 69.723, covalentRadius: 1.22, vdwRadius: 1.87, cpkColor: '#A16207' },
  { z: 32, symbol: 'Ge', nameRu: 'Германий', mass: 72.63, covalentRadius: 1.2, vdwRadius: 2.11, cpkColor: '#0F766E' },
  { z: 33, symbol: 'As', nameRu: 'Мышьяк', mass: 74.922, covalentRadius: 1.19, vdwRadius: 1.85, cpkColor: '#9333EA' },
  { z: 34, symbol: 'Se', nameRu: 'Селен', mass: 78.971, covalentRadius: 1.2, vdwRadius: 1.9, cpkColor: '#EA580C' },
  { z: 35, symbol: 'Br', nameRu: 'Бром', mass: 79.904, covalentRadius: 1.2, vdwRadius: 1.85, cpkColor: '#991B1B' },
  { z: 36, symbol: 'Kr', nameRu: 'Криптон', mass: 83.798, covalentRadius: 1.16, vdwRadius: 2.02, cpkColor: '#0284C7' },
  { z: 42, symbol: 'Mo', nameRu: 'Молибден', mass: 95.95, covalentRadius: 1.54, vdwRadius: 2.1, cpkColor: '#0E7490' },
  { z: 44, symbol: 'Ru', nameRu: 'Рутений', mass: 101.07, covalentRadius: 1.46, vdwRadius: 2.05, cpkColor: '#0D9488' },
  { z: 45, symbol: 'Rh', nameRu: 'Родий', mass: 102.91, covalentRadius: 1.42, vdwRadius: 2.0, cpkColor: '#047857' },
  { z: 46, symbol: 'Pd', nameRu: 'Палладий', mass: 106.42, covalentRadius: 1.39, vdwRadius: 1.63, cpkColor: '#0369A1' },
  { z: 47, symbol: 'Ag', nameRu: 'Серебро', mass: 107.87, covalentRadius: 1.45, vdwRadius: 1.72, cpkColor: '#CBD5E1' },
  { z: 50, symbol: 'Sn', nameRu: 'Олово', mass: 118.71, covalentRadius: 1.39, vdwRadius: 2.17, cpkColor: '#475569' },
  { z: 53, symbol: 'I', nameRu: 'Иод', mass: 126.9, covalentRadius: 1.39, vdwRadius: 1.98, cpkColor: '#6B21A8' },
  { z: 54, symbol: 'Xe', nameRu: 'Ксенон', mass: 131.29, covalentRadius: 1.4, vdwRadius: 2.16, cpkColor: '#0369A1' },
  { z: 74, symbol: 'W', nameRu: 'Вольфрам', mass: 183.84, covalentRadius: 1.62, vdwRadius: 2.1, cpkColor: '#0284C7' },
  { z: 77, symbol: 'Ir', nameRu: 'Иридий', mass: 192.22, covalentRadius: 1.41, vdwRadius: 2.02, cpkColor: '#1E3A8A' },
  { z: 78, symbol: 'Pt', nameRu: 'Платина', mass: 195.08, covalentRadius: 1.36, vdwRadius: 1.75, cpkColor: '#94A3B8' },
  { z: 79, symbol: 'Au', nameRu: 'Золото', mass: 196.97, covalentRadius: 1.36, vdwRadius: 1.66, cpkColor: '#D97706' },
  { z: 80, symbol: 'Hg', nameRu: 'Ртуть', mass: 200.59, covalentRadius: 1.32, vdwRadius: 1.55, cpkColor: '#94A3B8' },
  { z: 82, symbol: 'Pb', nameRu: 'Свинец', mass: 207.2, covalentRadius: 1.46, vdwRadius: 2.02, cpkColor: '#334155' },
];

const BY_Z = new Map<number, ElementInfo>();
const BY_SYMBOL = new Map<string, ElementInfo>();
for (const el of ELEMENTS_LIST) {
  BY_Z.set(el.z, el);
  BY_SYMBOL.set(el.symbol.toLowerCase(), el);
}

const FALLBACK_ELEMENT: ElementInfo = {
  z: 0,
  symbol: 'X',
  nameRu: 'Элемент',
  mass: 12.0,
  covalentRadius: 1.2,
  vdwRadius: 1.8,
  cpkColor: '#64748B',
};

export function getElementBySymbol(symbol: string): ElementInfo {
  const clean = symbol.trim().replace(/[^a-zA-Z]/g, '').toLowerCase();
  return BY_SYMBOL.get(clean) ?? { ...FALLBACK_ELEMENT, symbol: symbol.trim().slice(0, 2) || 'X' };
}

export function getElementByZ(z: number): ElementInfo {
  return BY_Z.get(z) ?? { ...FALLBACK_ELEMENT, z, symbol: `E${z}` };
}

/**
 * Automatic covalent bond detection with approximate bond order heuristics
 * for common organic / main-group bonds.
 */
export function inferBonds(atoms: Atom[]): Bond[] {
  const bonds: Bond[] = [];
  const n = atoms.length;
  for (let i = 0; i < n; i++) {
    const a = atoms[i];
    const ea = getElementBySymbol(a.symbol);
    for (let j = i + 1; j < n; j++) {
      const b = atoms[j];
      const eb = getElementBySymbol(b.symbol);
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const dz = a.z - b.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 0.4) continue;
      const rSum = ea.covalentRadius + eb.covalentRadius;
      const tolerance = a.symbol === 'H' || b.symbol === 'H' ? 0.25 : 0.42;
      if (d <= rSum + tolerance) {
        let order = 1;
        const pair = [a.symbol, b.symbol].sort().join('-');
        if (pair === 'C-C') {
          if (d < 1.25) order = 3;
          else if (d < 1.36) order = 2;
          else if (d < 1.43) order = 1.5;
        } else if (pair === 'C-O') {
          if (d < 1.16) order = 3;
          else if (d < 1.28) order = 2;
        } else if (pair === 'C-N') {
          if (d < 1.2) order = 3;
          else if (d < 1.33) order = 2;
          else if (d < 1.38) order = 1.5;
        } else if (pair === 'N-N') {
          if (d < 1.15) order = 3;
          else if (d < 1.3) order = 2;
        } else if (pair === 'O-O') {
          if (d < 1.28) order = 2;
        } else if (pair === 'N-O') {
          if (d < 1.25) order = 2;
        } else if (pair === 'C-S') {
          if (d < 1.66) order = 2;
        }
        bonds.push({ from: i, to: j, order, length: d });
      }
    }
  }
  return bonds;
}

/**
 * Computes Hill-system molecular formula (C first, then H, then alphabetical).
 */
export function computeHillFormula(atoms: Atom[]): string {
  const counts = new Map<string, number>();
  for (const a of atoms) {
    counts.set(a.symbol, (counts.get(a.symbol) ?? 0) + 1);
  }
  const keys = Array.from(counts.keys());
  const ordered: string[] = [];
  if (counts.has('C')) {
    ordered.push('C');
    if (counts.has('H')) ordered.push('H');
    for (const k of keys.sort()) {
      if (k !== 'C' && k !== 'H') ordered.push(k);
    }
  } else {
    ordered.push(...keys.sort());
  }
  return ordered
    .map((k) => {
      const c = counts.get(k) ?? 1;
      return c === 1 ? k : `${k}${c}`;
    })
    .join('');
}

export function computeCenterOfMass(atoms: Atom[]): [number, number, number] {
  if (atoms.length === 0) return [0, 0, 0];
  let mx = 0, my = 0, mz = 0, totalM = 0;
  for (const a of atoms) {
    const m = getElementBySymbol(a.symbol).mass;
    mx += a.x * m;
    my += a.y * m;
    mz += a.z * m;
    totalM += m;
  }
  if (totalM === 0) return [0, 0, 0];
  return [mx / totalM, my / totalM, mz / totalM];
}
