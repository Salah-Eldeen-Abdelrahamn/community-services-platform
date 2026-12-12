const toNum = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

const rad = (d) => (d * Math.PI) / 180;

/** Haversine distance in km (rounded to 1 decimal). Returns null if any coordinate is missing. */
function distanceKm(lat1, lng1, lat2, lng2) {
  const a = [toNum(lat1), toNum(lng1), toNum(lat2), toNum(lng2)];
  if (a.some((x) => x === null)) return null;
  const [la1, lo1, la2, lo2] = a;
  const R = 6371;
  const dLat = rad(la2 - la1);
  const dLng = rad(lo2 - lo1);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

module.exports = { toNum, distanceKm };
