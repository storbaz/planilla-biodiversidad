// Conversión UTM (WGS84 o SIRGAS) a grados decimales. Todo ocurre en el navegador.
const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996, E2 = F * (2 - F), EP2 = E2 / (1 - E2);
const E1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
const deg = (r) => (r * 180) / Math.PI;

export function toLatLon(east, north, zone) {
  const x = east - 500000, m = (north - 1e7) / K0;
  const mu = m / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256));
  const p = mu + ((3 * E1) / 2 - (27 * E1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * E1 ** 2) / 16 - (55 * E1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * E1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * E1 ** 4) / 512) * Math.sin(8 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = EP2 * c * c;
  const N = A / Math.sqrt(1 - E2 * s * s), R = (A * (1 - E2)) / (1 - E2 * s * s) ** 1.5, D = x / (N * K0);
  const lat = p - ((N * Math.tan(p)) / R) * (D ** 2 / 2 - ((5 + 3 * t + 10 * C - 4 * C * C - 9 * EP2) * D ** 4) / 24
    + ((61 + 90 * t + 298 * C + 45 * t * t - 252 * EP2 - 3 * C * C) * D ** 6) / 720);
  const lon = (D - ((1 + 2 * t + C) * D ** 3) / 6 + ((5 - 2 * C + 28 * t - 3 * C * C + 8 * EP2 + 24 * t * t) * D ** 5) / 120) / c;
  return [deg(lat), zone * 6 - 183 + deg(lon)];
}

// Extremos oeste y este de Chile continental por grado de latitud sur (Natural Earth 1:50m).
const BANDS = {17: [-69.9, -69.2], 18: [-70.4, -68.9], 19: [-70.3, -68.5], 20: [-70.2, -68.4], 21: [-70.2, -68.1], 22: [-70.4, -67.0], 23: [-70.6, -67.0], 24: [-70.6, -67.3], 25: [-70.7, -68.4], 26: [-70.8, -68.3], 27: [-71.1, -68.3], 28: [-71.5, -69.3], 29: [-71.5, -69.8], 30: [-71.7, -69.8], 31: [-71.7, -70.3], 32: [-71.6, -70.0], 33: [-71.9, -69.8], 34: [-72.2, -69.9], 35: [-72.8, -70.4], 36: [-73.2, -70.4], 37: [-73.7, -71.1], 38: [-73.5, -70.8], 39: [-73.7, -71.4], 40: [-74.0, -71.7], 41: [-74.1, -71.8], 42: [-74.3, -71.8], 43: [-74.8, -71.7], 44: [-75.1, -71.2], 45: [-75.1, -71.3], 46: [-75.7, -71.7], 47: [-75.3, -71.9], 48: [-75.7, -72.3], 49: [-75.6, -73.0], 50: [-75.5, -72.3], 51: [-75.3, -70.9], 52: [-75.0, -68.4], 53: [-74.4, -68.6], 54: [-73.1, -67.2], 55: [-71.0, -66.4]};
const ISLANDS = [[-27.4, -26.9, -109.6, -109.1], [-26.7, -26.2, -80.3, -79.7], [-34, -33.4, -81.1, -78.6]];
export function inChile(lat, lon) {
  if (ISLANDS.some(([s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e)) return true;
  const band = BANDS[Math.floor(-lat)];
  // Un grado de margen al oeste para las estaciones marinas; al este, solo la imprecisión del mapa.
  return !!band && lon >= band[0] - 1 && lon <= band[1] + 0.1;
}

export function number(text) {
  const s = String(text).trim().replace(/[\s\u00a0]/g, "");
  if (!/^[-+]?[\d.,]*\d[\d.,]*$/.test(s)) return null;
  const dots = s.split(".").length - 1, commas = s.split(",").length - 1;
  const decimal = dots && commas ? (s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : ".") : dots === 1 ? "." : commas === 1 ? "," : "";
  const plain = Number(s.replace(/[.,]/g, "")), value = Number(s.replace(/[.,]/g, (c, i) => (c === decimal && i === s.lastIndexOf(decimal) ? "." : "")));
  // «350.123» es 350 mil si solo así puede ser una coordenada UTM.
  if (dots + commas === 1 && /[.,]\d{3}$/.test(s) && Math.abs(value) < 1e5 && plain >= 1e5) return plain;
  return value;
}

const isEast = (n) => n >= 160000 && n <= 840000, isNorth = (n) => n >= 3.7e6 && n <= 8.2e6;
const isLat = (n) => Math.abs(n) >= 17 && Math.abs(n) <= 57, isLon = (n) => Math.abs(n) >= 66 && Math.abs(n) <= 110;
const cells = (line) => (line.includes("\t") ? line.split("\t") : line.includes(";") ? line.split(";") : line.trim().split(/\s+/)).map((c) => c.trim());

export function convert(text, zone) {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  let zoneColumn = -1;
  return lines.flatMap((line, index) => {
    const row = cells(line), nums = row.map(number);
    const e = nums.findIndex((n) => n != null && isEast(n)), n = nums.findIndex((v) => v != null && isNorth(v));
    if (index === 0 && e < 0 && n < 0 && row.some((c) => /este|norte|huso|zona|lat|lon|^[xy]$/i.test(c))) {
      zoneColumn = row.findIndex((c) => /huso|zona/i.test(c));
      return [];
    }
    if (!line.trim()) return [{ name: "", error: "Fila vacía" }];
    const name = row.find((c, i) => c && i !== e && i !== n && i !== zoneColumn) ?? "";
    if (e < 0 || n < 0) {
      const la = nums.findIndex((v) => v != null && !Number.isInteger(v) && isLat(v)), lo = nums.findIndex((v) => v != null && !Number.isInteger(v) && isLon(v));
      if (la < 0 || lo < 0) return [{ name, error: e < 0 && n < 0 ? "No encuentro coordenadas UTM" : e < 0 ? "Falta el Este" : "Falta el Norte" }];
      const lat = -Math.abs(nums[la]), lon = -Math.abs(nums[lo]);
      const label = row.find((c, i) => c && i !== la && i !== lo) ?? "";
      if (!inChile(lat, lon)) return [{ name: label, lat, lon, warn: "Cae fuera de Chile" }];
      return [{ name: label, lat, lon, note: nums[la] > 0 || nums[lo] > 0 ? "Ya estaba en grados: puse el signo negativo" : "Ya estaba en grados" }];
    }
    const own = row.map((c, i) => (i === zoneColumn ? /^(\d{1,2})/ : /^(\d{1,2})\s?[A-HJ-NP-Z]$/i).exec(c)?.[1]).find(Boolean);
    const z = Number(own ?? zone), [lat, lon] = toLatLon(nums[e], nums[n], z);
    if (z < 12 || z > 19) return [{ name, error: `Huso ${z}: en Chile se usan 18 y 19, y 12 o 17 en las islas` }];
    const others = [19, 18, 17, 12].filter((o) => o !== z && inChile(...toLatLon(nums[e], nums[n], o)));
    if (!inChile(lat, lon)) return [{ name, lat, lon, warn: others.length ? `Cae fuera de Chile. Con el huso ${others[0]} caería dentro` : "Cae fuera de Chile" }];
    return [{ name, lat, lon, note: others.length ? `Con el huso ${others[0]} también caería en Chile: confirma el huso` : "" }];
  });
}
