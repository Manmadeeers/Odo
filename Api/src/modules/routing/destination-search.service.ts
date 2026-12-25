import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { SearchDestinationsDto } from './dto/search-destinations.dto.js';
import type { DestinationMatch } from './routing.types.js';

const photonFeatureSchema = z.object({
  geometry: z.object({
    type: z.literal('Point'),
    coordinates: z.tuple([
      z.number().min(-180).max(180),
      z.number().min(-90).max(90),
    ]),
  }),
  properties: z.object({
    name: z.string().optional(),
    housenumber: z.string().optional(),
    street: z.string().optional(),
    locality: z.string().optional(),
    district: z.string().optional(),
    city: z.string().optional(),
    county: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    countrycode: z.string().optional(),
    postcode: z.string().optional(),
  }),
});

const photonResponseSchema = z.object({
  features: z.array(photonFeatureSchema),
});
const destinationCountry = 'BY';
const addressNumbers =
  /(?<![\p{L}\p{N}-])\p{Nd}+(?:[/-]\p{Nd}+)*(?:\p{L})?(?![\p{L}\p{N}-])/gu;

@Injectable()
export class DestinationSearchService {
  private readonly photonUrl: string;

  constructor(config: ConfigService) {
    this.photonUrl = config.getOrThrow<string>('PHOTON_URL').replace(/\/$/, '');
  }

  async search({
    query,
    locale,
  }: SearchDestinationsDto): Promise<DestinationMatch[]> {
    const url = new URL(`${this.photonUrl}/api`);
    url.searchParams.set('q', query);
    url.searchParams.set('limit', '12');
    url.searchParams.set('countrycode', destinationCountry);
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8_000),
        headers: {
          Accept: 'application/json',
          'Accept-Language': locale === 'en' ? 'en' : `${locale},en;q=0.8`,
          'User-Agent': 'Odo Bike Tracker (https://github.com/Manmadeeers/Odo)',
        },
      });
      if (!response.ok) throw new Error('Destination search failed');
      const { features } = photonResponseSchema.parse(await response.json());
      const requestedNumbers = query.toLowerCase().match(addressNumbers) ?? [];
      const matches = new Map<string, DestinationMatch>();
      for (const { geometry, properties } of features) {
        if (properties.countrycode?.toUpperCase() !== destinationCountry)
          continue;
        const {
          name,
          street,
          housenumber,
          locality,
          district,
          city,
          county,
          state,
          country,
          postcode,
        } = properties;
        // Photon may return a street or a nearby house for an unknown house number.
        const matchedNumbers: string[] =
          [
            name,
            street,
            housenumber,
            locality,
            district,
            city,
            county,
            state,
            postcode,
          ]
            .join(' ')
            .toLowerCase()
            .match(addressNumbers) ?? [];
        if (
          !requestedNumbers.every((number) => matchedNumbers.includes(number))
        )
          continue;

        const addressName = street ?? locality ?? city;
        const address =
          housenumber && addressName
            ? `${addressName} ${housenumber}`
            : undefined;
        const label = name || address || street;
        if (!label) continue;
        const context = [
          ...new Set([
            address,
            locality,
            district,
            city,
            county,
            state,
            country,
          ]),
        ]
          .filter((part) => part && part !== label)
          .join(', ');
        const key = `${label}, ${context}`;
        if (!matches.has(key)) {
          matches.set(key, {
            label,
            context,
            point: {
              lat: geometry.coordinates[1],
              lon: geometry.coordinates[0],
            },
          });
        }
        if (matches.size === 6) break;
      }
      return [...matches.values()];
    } catch {
      throw new ServiceUnavailableException(
        'Destination search is temporarily unavailable. Try again.',
      );
    }
  }
}
