import { useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { Store, ShoppingBag, BadgeCheck, Ticket, Info } from 'lucide-react';

// Plain, honest answers for businesses and shoppers. No unprovable claims
// (no invented customer numbers, no ratings). Posting is free today.
const HowItWorks = () => {
  useEffect(() => {
    const previous = document.title;
    document.title = 'How DealPass Works: Free Local Deals & Passes for Businesses';
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-10">
        <header className="text-center space-y-4">
          <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white">How DealPass works</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            DealPass is a discovery platform for local deals. Deals are posted by the businesses
            themselves; DealPass does not sell the products or services.
          </p>
        </header>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Store className="w-6 h-6 text-primary" /> For businesses
            </h2>
            <p className="text-gray-600 dark:text-gray-300">Four plain steps, and posting is free today.</p>
            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">1</span>
                <span><strong>Post a deal</strong>: a short title, what the customer gets, and an end date.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">2</span>
                <span><strong>We review it</strong>: a person checks every deal before it goes live, so listings stay family-safe and honest.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">3</span>
                <span><strong>It goes live</strong>: your deal gets its own public page and QR code.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">4</span>
                <span><strong>Customers show the pass</strong>: they show the coupon or QR code on their phone at your counter.</span>
              </li>
            </ol>
            <div className="pt-2">
              <Button asChild data-umami-event="Post a deal" size="lg" className="font-bold">
                <a href="/post">Post a deal</a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Info className="w-5 h-5 text-primary" /> What it costs today
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                Posting a deal is free today. We are not charging businesses to list right now. If that
                ever changes we will say so plainly before any charge applies.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-primary" /> How review works
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                Every deal is checked by a person before it appears on the site. Most reviews are quick.
                A deal only goes live once it has been approved, and you can ask us to change or remove it
                at any time.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Ticket className="w-5 h-5 text-primary" /> What a pass looks like
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                A pass is a coupon code with a QR code, shown on the shopper's phone. It carries the deal
                details, the dates it is valid and any conditions.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Ticket className="w-5 h-5 text-primary" /> How redemption works
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                The shopper opens the deal and shows the coupon or QR code when they pay. The business
                applies the discount and the shopper pays the business directly. DealPass does not take a
                payment and is not part of the sale.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <ShoppingBag className="w-6 h-6 text-primary" /> For shoppers
            </h2>
            <p className="text-gray-600 dark:text-gray-300">Find a deal near you, save it to your pass, and show it when you pay.</p>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">1</span>
                <span><strong>Find deals near you</strong>: type a suburb or postcode and pick from a list, or use "Near me".</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">2</span>
                <span><strong>Save the deal to your pass</strong>: it is kept on your own device.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-8 h-8 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">3</span>
                <span><strong>Show it at the business when you pay</strong>: the business applies the discount.</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/offers">
                <Button data-umami-event="Find deals near me" variant="outline" size="lg" className="font-semibold border-2">
                  Find deals near me
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/for-businesses" className="text-primary font-medium hover:underline">For businesses</Link>
          <a href="/post" className="text-primary font-medium hover:underline">Post a deal</a>
          <Link to="/faq" className="text-primary font-medium hover:underline">FAQ</Link>
        </div>
      </div>
    </div>
  );
};

export default HowItWorks;
