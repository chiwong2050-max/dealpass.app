// The main cities shown as "Deals by city" links and listed in the city
// sitemap. Each entry matches a real /deals/<Country>/<City> page; the route
// creates the page from live deals and never shows placeholder deals.

export interface CityGroup {
  country: string;
  cities: string[];
}

export const CITY_GROUPS: CityGroup[] = [
  { country: 'Australia', cities: ['Melbourne', 'Sydney', 'Brisbane', 'Perth', 'Adelaide'] },
  { country: 'United States', cities: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'] },
  { country: 'United Kingdom', cities: ['London', 'Manchester', 'Birmingham', 'Glasgow', 'Liverpool'] },
  { country: 'Canada', cities: ['Toronto', 'Vancouver', 'Montreal', 'Calgary', 'Ottawa'] },
  { country: 'New Zealand', cities: ['Auckland', 'Wellington', 'Christchurch', 'Hamilton', 'Dunedin'] },
  { country: 'Ireland', cities: ['Dublin', 'Cork', 'Galway', 'Limerick', 'Waterford'] },
  { country: 'Singapore', cities: ['Singapore'] },
  { country: 'India', cities: ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai'] },
  { country: 'Philippines', cities: ['Manila', 'Cebu City', 'Davao City', 'Quezon City', 'Iloilo City'] },
];

export interface CityLink {
  country: string;
  city: string;
}

/** Every linked city, flattened in display order. */
export const CITY_LINKS: CityLink[] = CITY_GROUPS.flatMap((group) =>
  group.cities.map((city) => ({ country: group.country, city }))
);

/** The public URL for a city page, in the exact shape the route expects. */
export const cityPath = (country: string, city: string): string =>
  `/deals/${encodeURIComponent(country)}/${encodeURIComponent(city)}`;
