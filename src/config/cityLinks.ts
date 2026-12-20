// Main city deal pages, grouped by country, shown on /offers. Each link opens
// the matching /deals/<Country>/<City> page.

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

/** The public URL for a city page, in the exact shape the server route expects. */
export const cityPath = (country: string, city: string): string =>
  `/deals/${encodeURIComponent(country)}/${encodeURIComponent(city)}`;
