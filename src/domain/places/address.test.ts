import { describe, expect, it } from 'vitest';
import { extractCity, findCityByName, isCityType, nearestCity } from './address';

describe('extractCity', () => {
  it('usa locality y el código de país', () => {
    expect(
      extractCity([
        { longText: 'Belém', shortText: 'Belém', types: ['sublocality'] },
        { longText: 'Lisboa', shortText: 'Lisboa', types: ['locality', 'political'] },
        { longText: 'Portugal', shortText: 'PT', types: ['country', 'political'] },
      ]),
    ).toEqual({ city: 'Lisboa', countryCode: 'PT', countryName: 'Portugal' });
  });

  it('en Reino Unido cae a postal_town', () => {
    expect(
      extractCity([
        { longText: 'London', shortText: 'London', types: ['postal_town'] },
        { longText: 'United Kingdom', shortText: 'GB', types: ['country'] },
      ]).city,
    ).toBe('London');
  });

  it('tolera datos vacíos', () => {
    expect(extractCity(undefined)).toEqual({ city: null, countryCode: null, countryName: null });
  });
});

describe('ciudades del viaje', () => {
  const cities = [
    { id: '1', title: 'Lisboa', countryCode: 'PT', lat: 38.7223, lng: -9.1393 },
    { id: '2', title: 'Sevilla', countryCode: 'ES', lat: 37.3891, lng: -5.9845 },
  ];

  it('encuentra por nombre sin importar tildes ni mayúsculas', () => {
    expect(findCityByName(cities, 'lisbóa', 'PT')?.id).toBe('1');
    expect(findCityByName(cities, 'Lisboa', 'ES')).toBeNull();
  });

  it('encuentra la ciudad más cercana dentro del radio', () => {
    expect(nearestCity(cities, { lat: 38.6916, lng: -9.2160 })?.id).toBe('1'); // Belém
    expect(nearestCity(cities, { lat: 40.4168, lng: -3.7038 })).toBeNull(); // Madrid
  });

  it('reconoce tipos de ciudad', () => {
    expect(isCityType(['locality', 'political'])).toBe(true);
    expect(isCityType(['museum', 'point_of_interest'])).toBe(false);
  });
});
