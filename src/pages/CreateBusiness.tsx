import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, Store, MapPin, Globe, Phone, Mail, UserCheck, Clock, Navigation } from 'lucide-react';
import { toast } from 'sonner';
import { REGIONS } from '@/config/regions';
import { useRegion } from '@/contexts/RegionContext';

interface DuplicateHint {
  id: string;
  tradingName: string;
  city?: string;
}

const CreateBusiness = () => {
  const navigate = useNavigate();
  const { region, city: regionCity, setCity } = useRegion();
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [duplicateHint, setDuplicateHint] = useState<DuplicateHint | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formData, setFormData] = useState({
    legalName: '',
    tradingName: '',
    description: '',
    address: '',
    city: regionCity || '',
    country: region.code === 'OTHER' ? '' : region.code,
    phone: '',
    email: '',
    website: '',
    logoUrl: '',
    coverImageUrl: '',
    categoryTags: '',
    openingHours: 'Mon-Fri: 9am - 5pm\nSat-Sun: Closed' // Default value
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors(prev => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  // Fill the city from the visitor's device location (timezone-derived place name).
  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported on this device.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        const detected = regionCity || '';
        setFormData(prev => ({ ...prev, city: detected }));
        setCity(detected);
        toast.success(detected ? `Located: ${detected}` : 'Location detected.');
        setGeoLoading(false);
      },
      () => {
        toast.error('Unable to retrieve your location.');
        setGeoLoading(false);
      }
    );
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!formData.tradingName.trim()) next.tradingName = 'Trading name is required.';
    if (!formData.legalName.trim()) next.legalName = 'Legal name is required.';
    if (!formData.address.trim()) next.address = 'Street address is required.';
    if (!formData.city.trim()) next.city = 'City is required.';
    if (!formData.country.trim()) next.country = 'Country is required.';
    if (!formData.email.trim()) next.email = 'Business email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) next.email = 'Enter a valid email address (like name@example.com).';
    if (formData.website.trim() && !/^https?:\/\/\S+$/i.test(formData.website.trim())) next.website = 'Enter a valid URL starting with https://';
    if (formData.logoUrl.trim() && !/^https?:\/\/\S+$/i.test(formData.logoUrl.trim())) next.logoUrl = 'Enter a valid URL starting with https://';
    if (formData.coverImageUrl.trim() && !/^https?:\/\/\S+$/i.test(formData.coverImageUrl.trim())) next.coverImageUrl = 'Enter a valid URL starting with https://';
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      const el = document.getElementById(firstKey);
      if (el) {
        el.focus();
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setLoading(true);

    // Concatenate opening hours into description for now as schema support is limited in MVP
    const fullDescription = `${formData.description}\n\nOPENING HOURS:\n${formData.openingHours}`;

    const selectedRegion = REGIONS[formData.country];

    const payload = {
        ...formData,
        // Store the connection's country/currency/timezone alongside the free-text city.
        currency: selectedRegion?.currency || 'USD',
        timezone: selectedRegion?.timezone || 'UTC',
        description: fullDescription,
        categoryTags: formData.categoryTags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0),
    };

    try {
      const response = await api.post('/businesses', payload);
      const duplicate = response.data?.possibleDuplicate as DuplicateHint | undefined;
      if (duplicate) {
        // Advisory only: the listing is still created (pending review). We just
        // let the owner know an existing page may already cover them.
        setDuplicateHint(duplicate);
        toast.success('Business registered. We noticed a possible match.');
      } else {
        toast.success('Business registered successfully! Welcome to the club.');
        navigate('/business/dashboard');
      }
    } catch (error: any) {
      console.error('Failed to create business:', error);
      const errorMessage = error.response?.data?.message || 'Failed to register business.';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4 min-h-screen bg-gray-50 dark:bg-gray-900 flex justify-center py-10">
      <Card className="w-full max-w-3xl">
        <CardHeader className="text-center">
          <div className="mx-auto bg-primary/10 p-4 rounded-full w-fit mb-4">
            <Store className="h-10 w-10 text-primary" />
          </div>
          <CardTitle className="text-3xl">Register Your Business</CardTitle>
          <CardDescription className="text-lg">
            Join the club. Start your 30-day free trial and connect with high-intent customers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6" data-growth="growth-theme-4" noValidate>
            
            {/* Basic Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Business Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="tradingName">Trading Name <span className="text-red-500">*</span></Label>
                  <Input
                    id="tradingName"
                    name="tradingName"
                    className="min-h-[44px] text-base"
                    placeholder="e.g. Joe's Coffee House"
                    value={formData.tradingName}
                    onChange={handleChange}
                    required
                  />
                  {errors.tradingName && <p className="text-sm text-red-600 mt-1" role="alert">{errors.tradingName}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="legalName">Legal Name <span className="text-red-500">*</span></Label>
                  <Input
                    id="legalName"
                    name="legalName"
                    className="min-h-[44px] text-base"
                    placeholder="e.g. Joseph Enterprises LLC"
                    value={formData.legalName}
                    onChange={handleChange}
                    required
                  />
                  {errors.legalName && <p className="text-sm text-red-600 mt-1" role="alert">{errors.legalName}</p>}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="description">About Your Business</Label>
                <Textarea
                  id="description"
                  name="description"
                  className="text-base"
                  placeholder="Tell customers what makes you special..."
                  value={formData.description}
                  onChange={handleChange}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                  <Label htmlFor="openingHours" className="flex items-center gap-2">
                     <Clock className="h-4 w-4" /> Opening Hours
                  </Label>
                  <Textarea
                    id="openingHours"
                    name="openingHours"
                    placeholder="e.g. Mon-Fri: 9am - 5pm"
                    value={formData.openingHours}
                    onChange={handleChange}
                    rows={3}
                    className="font-mono text-base"
                  />
              </div>

              <div className="space-y-2">
                  <Label htmlFor="categoryTags">Categories (comma separated)</Label>
                  <Input
                    id="categoryTags"
                    name="categoryTags"
                    className="min-h-[44px] text-base"
                    placeholder="e.g. Food, Cafe, Breakfast, Local"
                    value={formData.categoryTags}
                    onChange={handleChange}
                  />
              </div>
            </div>

            {/* Location */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2 flex items-center gap-2">
                  <MapPin className="h-5 w-5" /> Location
              </h3>
              <div className="space-y-2">
                <Label htmlFor="address">Street Address <span className="text-red-500">*</span></Label>
                <Input
                  id="address"
                  name="address"
                  autoComplete="street-address"
                  className="min-h-[44px] text-base"
                  placeholder="123 Main St"
                  value={formData.address}
                  onChange={handleChange}
                  required
                />
                  {errors.address && <p className="text-sm text-red-600 mt-1" role="alert">{errors.address}</p>}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="city">City <span className="text-red-500">*</span></Label>
                  <div className="flex gap-2 items-start">
                    <div className="flex-1">
                      <Input
                        id="city"
                        name="city"
                        autoComplete="address-level2"
                        className="min-h-[44px] text-base"
                        placeholder="e.g. New York"
                        value={formData.city}
                        onChange={handleChange}
                        required
                      />
                      {errors.city && <p className="text-sm text-red-600 mt-1" role="alert">{errors.city}</p>}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleUseLocation}
                      disabled={geoLoading}
                      title="Use my location"
                      className="min-h-[44px] shrink-0"
                    >
                      {geoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                      <span className="ml-2 hidden sm:inline">Use my location</span>
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="country">Country <span className="text-red-500">*</span></Label>
                  <Select
                    value={formData.country}
                    onValueChange={(value) => {
                      setFormData(prev => ({ ...prev, country: value }));
                      setErrors(prev => { if (!prev.country) return prev; const next = { ...prev }; delete next.country; return next; });
                      toast.success(`Selected: ${REGIONS[value]?.name || value}`);
                    }}
                  >
                    <SelectTrigger id="country" className="min-h-[44px] text-base">
                      <SelectValue placeholder="Select a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(REGIONS).map((r) => (
                        <SelectItem key={r.code} value={r.code}>
                          {r.flag} {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.country && <p className="text-sm text-red-600 mt-1" role="alert">{errors.country}</p>}
                </div>
              </div>
            </div>

            {/* Contact */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2 flex items-center gap-2">
                  <Globe className="h-5 w-5" /> Contact Info
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Business Email <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        className="pl-9 min-h-[44px] text-base"
                        placeholder="contact@business.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                  </div>
                  {errors.email && <p className="text-sm text-red-600 mt-1" role="alert">{errors.email}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                   <div className="relative">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        className="pl-9 min-h-[44px] text-base"
                        placeholder="+1 (555) 000-0000"
                        value={formData.phone}
                        onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website URL</Label>
                <Input
                  id="website"
                  name="website"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  className="min-h-[44px] text-base"
                  placeholder="https://example.com"
                  value={formData.website}
                  onChange={handleChange}
                />
                  {errors.website && <p className="text-sm text-red-600 mt-1" role="alert">{errors.website}</p>}
              </div>
            </div>

            {/* Branding */}
             <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Branding (Optional)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="logoUrl">Logo URL</Label>
                  <Input
                    id="logoUrl"
                    name="logoUrl"
                    type="url"
                    inputMode="url"
                    className="min-h-[44px] text-base"
                    placeholder="https://..."
                    value={formData.logoUrl}
                    onChange={handleChange}
                  />
                  {errors.logoUrl && <p className="text-sm text-red-600 mt-1" role="alert">{errors.logoUrl}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="coverImageUrl">Cover Image URL</Label>
                  <Input
                    id="coverImageUrl"
                    name="coverImageUrl"
                    type="url"
                    inputMode="url"
                    className="min-h-[44px] text-base"
                    placeholder="https://..."
                    value={formData.coverImageUrl}
                    onChange={handleChange}
                  />
                  {errors.coverImageUrl && <p className="text-sm text-red-600 mt-1" role="alert">{errors.coverImageUrl}</p>}
                </div>
              </div>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-400">
              Please check <a className="text-primary underline underline-offset-2" href="/listing-policy">what we can't list</a> before submitting.
            </p>
            <Button type="submit" className="w-full min-h-[48px] text-lg py-6" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Creating Business Profile...
                </>
              ) : (
                'Launch Business Profile'
              )}
            </Button>
            <p className="text-xs text-center text-gray-500">
                By clicking "Launch", you agree to our Partner Terms of Service.
            </p>
          </form>
        </CardContent>
      </Card>

      {/* Advisory duplicate hint. The listing is already saved for review; this
          only points the owner at a page that may already exist. */}
      <Dialog open={!!duplicateHint} onOpenChange={(open) => { if (!open) setDuplicateHint(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>This may already be listed</DialogTitle>
            <DialogDescription>
              We found a listing with a similar name or phone number
              {duplicateHint?.city ? ` in ${duplicateHint.city}` : ''}. If that page is yours, you can claim it
              instead of keeping a duplicate. Nothing is published automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <p className="rounded-lg border border-gray-200 dark:border-gray-700 p-3">
              Existing listing: <strong>{duplicateHint?.tradingName}</strong>
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button asChild variant="outline" className="flex-1">
                <Link to={`/biz/${duplicateHint?.id ?? ''}`} target="_blank" rel="noopener noreferrer">
                  View existing page
                </Link>
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  const id = duplicateHint?.id ?? '';
                  setDuplicateHint(null);
                  navigate(`/contact?topic=claim&business=${id}`);
                }}
              >
                Claim this business
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setDuplicateHint(null); navigate('/business/dashboard'); }}>
              This is a different business
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CreateBusiness;