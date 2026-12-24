import React, { useEffect, useState } from 'react';
import api from '@/services/api';
import { Offer } from '@/types';
import OfferCard from '@/components/OfferCard';
import { Loader2, Search, Utensils, Sparkles, Wrench, Palmtree, Dumbbell, Ticket, MapPin, Navigation, CalendarCheck, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useSearchParams, Link } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useRegion } from '@/contexts/RegionContext';
import { detectCityFromTimezone } from '@/config/regions';
import { CITY_GROUPS, cityPath } from '@/config/cityLinks';

const PAGE_SIZE = 12;

const OffersPage = () => {
  const { user } = useAuth();
  const { countryCode, city } = useRegion();
  const [searchParams] = useSearchParams();
  const initialCity = searchParams.get('location') || searchParams.get('city') || '';

  const [offers, setOffers] = useState<Offer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchHint, setSearchHint] = useState<{ original: string; corrected: string; message: string } | null>(null);

  // Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [locationTerm, setLocationTerm] = useState(initialCity || city || '');
  const [geoLoading, setGeoLoading] = useState(false);
  const [sortBy, setSortBy] = useState('newest');

  // New Filter
  const [validToday, setValidToday] = useState(false);

  // Real city values seen in live offers, offered as type-ahead choices so a
  // visitor can pick a suburb rather than rely on their current location.
  const [knownCities, setKnownCities] = useState<string[]>([]);

  const categories = [
      { id: 'All', label: 'All Deals', icon: null },
      { id: 'Food', label: 'Dining', icon: <Utensils className="w-4 h-4 mr-1" /> },
      { id: 'Spa', label: 'Beauty & Spa', icon: <Sparkles className="w-4 h-4 mr-1" /> },
      { id: 'Services', label: 'Services', icon: <Wrench className="w-4 h-4 mr-1" /> },
      { id: 'Travel', label: 'Travel', icon: <Palmtree className="w-4 h-4 mr-1" /> },
      { id: 'Fitness', label: 'Fitness', icon: <Dumbbell className="w-4 h-4 mr-1" /> },
      { id: 'Fun', label: 'Fun', icon: <Ticket className="w-4 h-4 mr-1" /> },
  ];

  const fetchOffers = async (targetPage = page) => {
    try {
      setLoading(true);
      setError(null);
      let url = '/offers';
      const params = new URLSearchParams();

      const currentLoc = locationTerm;
      const currentSort = sortBy;

      if (activeCategory && activeCategory !== 'All') {
          const tagMap: any = {
              'Food': 'Food',
              'Spa': 'Spa',
              'Services': 'Service',
              'Travel': 'Travel',
              'Fitness': 'Fitness',
              'Fun': 'Fun'
          };
          params.append('category', tagMap[activeCategory] || activeCategory);
      }

      if (searchTerm) params.append('keyword', searchTerm);
      if (currentLoc) params.append('city', currentLoc);
      // Restrict results to the visitor's selected country.
      if (countryCode && countryCode !== 'OTHER') params.append('country', countryCode);
      if (currentSort) params.append('sort', currentSort);
      params.append('page', String(targetPage));
      params.append('limit', String(PAGE_SIZE));

      // Calculate current day short name (Mon, Tue, etc.)
      if (validToday) {
          const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          const today = days[new Date().getDay()];
          params.append('day', today);
      }

      const queryString = params.toString();
      if (queryString) url += `?${queryString}`;

      const response = await api.get(url);
      const nextOffers: Offer[] = response.data.offers || [];
      setOffers(nextOffers);
      setTotal(typeof response.data.total === 'number' ? response.data.total : nextOffers.length);
      setSearchHint(response.data.searchHint || null);

      // Remember the real city values we have seen so the picker fills up.
      const seen = nextOffers
        .map((o) => o.city || o.business?.city)
        .filter((value): value is string => Boolean(value));
      if (seen.length) {
        setKnownCities((prev) => Array.from(new Set([...prev, ...seen])).sort());
      }
    } catch (err: any) {
      console.error('Failed to fetch offers:', err);
      if (err.response?.status !== 404) {
         const errorMessage = err.response?.data?.message || 'Failed to load offers.';
         setError(errorMessage);
         toast.error(errorMessage);
      } else {
         setOffers([]);
         setTotal(0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialCity && user?.city && !locationTerm) {
        setLocationTerm(user.city);
    }
  }, [user]);

  useEffect(() => {
      fetchOffers(page);
  }, [activeCategory, sortBy, validToday, countryCode, page]); // Re-fetch when these change

  // Embed FAQPage structured data on this page only, matching the visible accordion text.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Local deals - FAQ';
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Do I have to pay for the deal upfront?',
          acceptedAnswer: { '@type': 'Answer', text: 'Most deals\'t require upfront payment. You typically show the pass at the business when you pay, and the discount is applied to your bill. However, some offers may require you to purchase a gift card or voucher first — always check the deal details.' },
        },
        {
          '@type': 'Question',
          name: 'How long are deals valid?',
          acceptedAnswer: { '@type': 'Answer', text: 'Deal validity varies by business. Some are valid for a few days, others for several weeks or months. Always check the expiration date on the deal page before planning your visit.' },
        },
        {
          '@type': 'Question',
          name: 'Can I combine multiple deals on one visit?',
          acceptedAnswer: { '@type': 'Answer', text: 'Generally, no. Most businesses only allow one deal per customer per visit. Some may allow stacking if the terms permit, but the safest approach is to use one deal per transaction.' },
        },
        {
          '@type': 'Question',
          name: 'What if a deal has already expired?',
          acceptedAnswer: { '@type': 'Answer', text: 'Expired deals are removed from the site. If you come across a deal that appears active but the end date has passed, you can report it using the "Report a problem" link on the deal page, and the team will review it.' },
        },
      ],
    });
    document.head.appendChild(script);
    return () => {
      document.head.removeChild(script);
      document.title = previousTitle;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
      e.preventDefault();
      setPage(1);
      fetchOffers(1);
  };

  const changeCategory = (id: string) => {
      setActiveCategory(id);
      setPage(1);
  };

  const clearFilters = () => {
      setActiveCategory('All');
      setSearchTerm('');
      setLocationTerm('');
      setSortBy('newest');
      setValidToday(false);
      setPage(1);
      fetchOffers(1);
  };

  // Encourage a visitor to invite a local business to DealPass. Uses the native
  // Web Share API where available and falls back to copying the link.
  const handleTellBusiness = async () => {
    const url = `${window.location.origin}/for-businesses`;
    const shareData = {
      title: 'DealPass',
      text: 'DealPass helps local businesses post a deal for free. Post your first deal here:',
      url,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied to clipboard');
      }
    } catch (err) {
      // The visitor dismissed the share sheet - nothing to do.
    }
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
        toast.error("Geolocation is not supported");
        return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                // Use the visitor's selected city, falling back to the
                // timezone-derived place name when none is set.
                const detectedCity = city || detectCityFromTimezone();
                setLocationTerm(detectedCity);
                toast.success(`Located: ${detectedCity}`);
                setPage(1);
                setTimeout(() => fetchOffers(1), 50);
            } catch (err) {
                toast.error("Failed to get location");
            } finally {
                setGeoLoading(false);
            }
        },
        (error) => {
            setGeoLoading(false);
            toast.error("Unable to retrieve location");
        }
    );
  };

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="container mx-auto p-4 min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
        <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Local deals near you</h1>
            <p className="text-sm text-gray-500">Type a suburb or postcode and pick from the list, or tap Near me.</p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row w-full lg:w-auto gap-2 items-center">
            <div className="relative w-full sm:w-48">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search keywords..."
                    className="pl-9 bg-white"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label="Search keywords"
                />
            </div>

            <div className="relative w-full sm:w-40 flex gap-1">
                <div className="relative flex-grow">
                    <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Suburb or postcode"
                        className="pl-9 bg-white"
                        list="known-cities"
                        value={locationTerm}
                        onChange={(e) => setLocationTerm(e.target.value)}
                        aria-label="Suburb or postcode"
                    />
                    <datalist id="known-cities">
                        {knownCities.map((c) => (
                            <option key={c} value={c} />
                        ))}
                    </datalist>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="flex-shrink-0"
                    onClick={handleNearMe}
                    disabled={geoLoading}
                    aria-label="Use my current location"
                    title="Near me"
                >
                   {geoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4 text-blue-600" />}
                </Button>
            </div>

            <Select value={sortBy} onValueChange={(value) => { setSortBy(value); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-36 bg-white">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="az">A to Z</SelectItem>
                <SelectItem value="ending_soon">Ending Soon</SelectItem>
              </SelectContent>
            </Select>

            <Button type="submit" id="search-btn" data-umami-event="Find deals near me" className="w-full sm:w-auto">Search</Button>
        </form>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6 items-center justify-between">
          {/* Category Pills */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide flex-grow w-full">
              {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => changeCategory(cat.id)}
                    className={`
                        flex items-center px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors
                        ${activeCategory === cat.id
                            ? 'bg-primary text-white shadow-md'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 border'}
                    `}
                  >
                      {cat.icon}
                      {cat.label}
                  </button>
              ))}
          </div>

          {/* Valid Today Toggle */}
          <div className="flex items-center space-x-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-full border shadow-sm flex-shrink-0">
              <Switch id="valid-today" checked={validToday} onCheckedChange={(checked) => { setValidToday(checked); setPage(1); }} />
              <Label htmlFor="valid-today" className="cursor-pointer flex items-center gap-1.5 text-sm font-medium">
                  <CalendarCheck className="w-4 h-4 text-green-600" /> Valid Today
              </Label>
          </div>
      </div>

      {!loading && total > 0 && (
        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
          {total} {total === 1 ? 'deal' : 'deals'}{locationTerm ? ` in ${locationTerm}` : ''} found.
        </p>
      )}

      {!loading && searchHint && offers.length > 0 && (
        <div className="mb-4 text-sm text-gray-500 dark:text-gray-400">
          {searchHint.message}{' '}
          <button
            type="button"
            className="underline hover:text-gray-700 dark:hover:text-gray-200"
            onClick={() => { setSearchTerm(searchHint.original); setPage(1); fetchOffers(1); }}
          >
            Search instead for &ldquo;{searchHint.original}&rdquo;
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : error ? (
         <div className="text-center py-20 text-red-500">
            <p>{error}</p>
            <Button variant="link" onClick={clearFilters}>Try again</Button>
         </div>
      ) : offers.length === 0 ? (
        <div className="text-center py-20 max-w-lg mx-auto">
          <p className="text-2xl font-bold text-gray-900 dark:text-white mb-2">No deals here yet.</p>
          <p className="text-lg text-gray-500 mb-2">
            We only list real deals posted by local businesses - we never show placeholder deals.
          </p>
          <p className="text-gray-500 mb-6">
            Know a business that should be here? Send them this link.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild data-umami-event="Post a deal" size="lg" className="h-14 px-8 text-lg font-bold w-full sm:w-auto">
              <a href="/post">Post a deal</a>
            </Button>
            <Button variant="outline" size="lg" className="h-14 px-6" onClick={handleTellBusiness}>
              <Share2 className="w-5 h-5 mr-2" /> Send them this link
            </Button>
          </div>
          <Button variant="link" onClick={clearFilters} className="mt-4">
            Clear Filters
          </Button>
        </div>
      ) : (
        <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
            ))}
            </div>

            {pageCount > 1 && (
              <nav className="flex flex-wrap items-center justify-center gap-2 mt-8" aria-label="Results pages">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((number) => (
                  <Button
                    key={number}
                    variant={number === page ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPage(number)}
                    aria-current={number === page ? 'page' : undefined}
                  >
                    {number}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                >
                  Next
                </Button>
              </nav>
            )}
        </>
      )}

      <section className="mt-10 border-t pt-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Deals by city</h2>
        {CITY_GROUPS.map((group) => (
          <div key={group.country} className="mt-3">
            <p className="font-medium text-gray-700 dark:text-gray-300">{group.country}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {group.cities.map((cityName) => (
                <Link
                  key={`${group.country}-${cityName}`}
                  to={cityPath(group.country, cityName)}
                  className="text-sm text-blue-600 hover:underline dark:text-blue-400"
                >
                  {cityName}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section data-growth="growth-theme-3" className="mt-10 border-t pt-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Make the most of local deals</h2>
        <p className="text-gray-600 dark:text-gray-300 text-sm mb-6">
          Local deals are a great way to try new things in your neighborhood without breaking the bank. From coffee shop discounts to spa specials, the key is to act fast — most deals have a limited run or an expiration date. Always read the fine print: some offers are dine-in only, others require a minimum spend, and many are valid on weekdays only. To get the most value, save deals you're interested in and check them before you go. Look for deals that match your routine — a lunch special near your office or a weekend family deal — so you naturally discover savings on things you already do. And remember: the best deals come from businesses that want to introduce themselves, so don't hesitate to try somewhere new. Even a small discount can lead to a new favorite spot.
        </p>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <Accordion type="single" collapsible className="w-full">
              {[
                {
                  question: 'Do I have to pay for the deal upfront?',
                  answer:
                    'Most deals don\'t require upfront payment. You typically show the pass at the business when you pay, and the discount is applied to your bill. However, some offers may require you to purchase a gift card or voucher first — always check the deal details.',
                },
                {
                  question: 'How long are deals valid?',
                  answer:
                    'Deal validity varies by business. Some are valid for a few days, others for several weeks or months. Always check the expiration date on the deal page before planning your visit.',
                },
                {
                  question: 'Can I combine multiple deals on one visit?',
                  answer:
                    'Generally, no. Most businesses only allow one deal per customer per visit. Some may allow stacking if the terms permit, but the safest approach is to use one deal per transaction.',
                },
                {
                  question: 'What if a deal has already expired?',
                  answer:
                    'Expired deals are removed from the site. If you come across a deal that appears active but the end date has passed, you can report it using the "Report a problem" link on the deal page, and the team will review it.',
                },
              ].map((item, index) => (
                <AccordionItem key={item.question} value={`deal-faq-${index}`}>
                  <AccordionTrigger className="text-left text-sm font-medium">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 dark:text-gray-300 text-sm">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>

        <div className="mt-6 text-sm text-gray-500 dark:text-gray-400">
          <Link to="/how-it-works" className="underline hover:text-gray-700 dark:hover:text-gray-200">
            How DealPass works
          </Link>
          <span className="mx-2">|</span>
          <Link to="/offers?category=Food" className="underline hover:text-gray-700 dark:hover:text-gray-200">
            Food deals
          </Link>
          <span className="mx-2">|</span>
          <Link to="/offers?category=Spa" className="underline hover:text-gray-700 dark:hover:text-gray-200">
            Spa & beauty deals
          </Link>
        </div>
      </section>
    </div>
  );
};

export default OffersPage;
