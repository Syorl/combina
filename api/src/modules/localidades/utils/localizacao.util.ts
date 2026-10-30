export function normalizarNomeBusca(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function calcularDistanciaHaversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const RAIO_TERRA_KM = 6371;
  const paraRadianos = (graus: number): number => (graus * Math.PI) / 180;

  const dLat = paraRadianos(lat2 - lat1);
  const dLon = paraRadianos(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(paraRadianos(lat1)) *
      Math.cos(paraRadianos(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return RAIO_TERRA_KM * c;
}

export const LIMITES_BRASIL = {
  LATITUDE_MIN: -34.0,
  LATITUDE_MAX: 5.5,
  LONGITUDE_MIN: -74.0,
  LONGITUDE_MAX: -28.0,
} as const;

export function coordenadasDentroDoBrasil(lat: number, lng: number): boolean {
  return (
    lat >= LIMITES_BRASIL.LATITUDE_MIN &&
    lat <= LIMITES_BRASIL.LATITUDE_MAX &&
    lng >= LIMITES_BRASIL.LONGITUDE_MIN &&
    lng <= LIMITES_BRASIL.LONGITUDE_MAX
  );
}
