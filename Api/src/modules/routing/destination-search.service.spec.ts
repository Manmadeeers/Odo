import { ConfigService } from '@nestjs/config';
import { DestinationSearchService } from './destination-search.service.js';
import { searchDestinationsSchema } from './dto/search-destinations.dto.js';

const city = {
  name: 'Минск',
  city: 'Минск',
  country: 'Беларусь',
  countrycode: 'BY',
};
const street = {
  street: 'улица Ленина',
  city: 'Минск',
  country: 'Беларусь',
  countrycode: 'BY',
};
const geometry = { type: 'Point', coordinates: [27.56, 53.9] };

describe('DestinationSearchService', () => {
  const service = new DestinationSearchService(
    new ConfigService({
      PHOTON_URL: 'http://photon:2322',
    }),
  );

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('finds and labels a city using the configured Photon service', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({ features: [{ geometry, properties: city }] }),
      );
    vi.stubGlobal('fetch', fetch);

    const result = await service.search(
      searchDestinationsSchema.parse({ query: ' Минск ', locale: 'ru' }),
    );

    expect(fetch).toHaveBeenCalledWith(
      new URL(
        'http://photon:2322/api?q=%D0%9C%D0%B8%D0%BD%D1%81%D0%BA&limit=12&countrycode=BY',
      ),
      expect.objectContaining({
        headers: expect.objectContaining({ 'Accept-Language': 'ru,en;q=0.8' }),
      }),
    );
    expect(result).toEqual([
      { label: 'Минск', context: 'Беларусь', point: { lat: 53.9, lon: 27.56 } },
    ]);
  });

  it.each([
    ['Гродно', 'ru', 'ru,en;q=0.8'],
    ['Гродна', 'be', 'be,en;q=0.8'],
    ['Hrodna', 'en', 'en'],
  ])(
    'keeps %s searches in Belarus regardless of the spelling',
    async (query, locale, acceptLanguage) => {
      const request = vi.fn().mockResolvedValue(
        Response.json({
          features: [
            { geometry, properties: { name: query, countrycode: 'RU' } },
            { geometry, properties: { name: query } },
            {
              geometry,
              properties: {
                name: 'Hrodna',
                country: 'Belarus',
                countrycode: 'BY',
              },
            },
          ],
        }),
      );
      vi.stubGlobal('fetch', request);

      const input = searchDestinationsSchema.parse({ query, locale });
      await expect(service.search(input)).resolves.toEqual([
        {
          label: 'Hrodna',
          context: 'Belarus',
          point: { lat: 53.9, lon: 27.56 },
        },
      ]);
      const url = new URL('http://photon:2322/api');
      url.search = new URLSearchParams({
        q: query,
        limit: '12',
        countrycode: 'BY',
      }).toString();
      expect(request).toHaveBeenCalledWith(
        url,
        expect.objectContaining({
          headers: expect.objectContaining({
            'Accept-Language': acceptLanguage,
          }),
        }),
      );
    },
  );

  it('shows the landmark name and keeps its street address in the context', async () => {
    const castle = {
      name: 'Мирский Замок',
      street: 'Красноармейская улица',
      housenumber: '2',
      district: 'Мир',
      country: 'Беларусь',
      countrycode: 'by',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          features: [
            {
              geometry: {
                type: 'Point',
                coordinates: [26.4732817, 53.4511969],
              },
              properties: castle,
            },
          ],
        }),
      ),
    );

    await expect(
      service.search({ query: 'Мирский замок', locale: 'ru' }),
    ).resolves.toEqual([
      {
        label: 'Мирский Замок',
        context: 'Красноармейская улица 2, Мир, Беларусь',
        point: { lat: 53.4511969, lon: 26.4732817 },
      },
    ]);
  });

  it('returns an empty result for a missing house number instead of suggesting a nearby point', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          Response.json({
            features: [
              { geometry, properties: street },
              { geometry, properties: { ...street, housenumber: '12' } },
            ],
          }),
        ),
      ),
    );

    await expect(
      service.search({ query: 'Минск, улица Ленина 123', locale: 'ru' }),
    ).resolves.toEqual([]);
    await expect(
      service.search({ query: 'Минск, улица Ленина 12', locale: 'ru' }),
    ).resolves.toEqual([
      {
        label: 'улица Ленина 12',
        context: 'Минск, Беларусь',
        point: { lat: 53.9, lon: 27.56 },
      },
    ]);
  });

  it('reports an outage separately from an empty search', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
    );

    await expect(
      service.search({ query: 'Минск', locale: 'ru' }),
    ).rejects.toMatchObject({ status: 503 });
  });
});

// The language index is built by Photon, so a mocked response cannot test it.
describe.runIf(process.env.TEST_PHOTON_URL)('Belarus Photon index', () => {
  it.each([
    ['Мирский замок', 'ru', 'Мирский Замок'],
    ['Мірскі замак', 'be', 'Мірскі Замак'],
    ['Mir Castle', 'en', 'Mir Castle'],
    ['Мирский замок', 'en', 'Mir Castle'],
  ] as const)(
    'finds %s in Mir with the %s locale',
    async (query, locale, name) => {
      const service = new DestinationSearchService(
        new ConfigService({ PHOTON_URL: process.env.TEST_PHOTON_URL }),
      );
      const [first] = await service.search({ query, locale });
      expect(first.label.toLowerCase()).toBe(name.toLowerCase());
      expect(first.point.lat).toBeCloseTo(53.451, 2);
      expect(first.point.lon).toBeCloseTo(26.473, 2);
    },
  );
});
