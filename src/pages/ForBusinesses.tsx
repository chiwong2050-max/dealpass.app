import { useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { Store, BadgeCheck, Ticket, QrCode, Share2 } from 'lucide-react';

// Plain answers for businesses. Posting is free today; nothing here claims
// numbers or ratings we cannot prove.
const ForBusinesses = () => {
  useEffect(() => {
    const previous = document.title;
    document.title = 'For local businesses - DealPass';
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-10">
        <header className="text-center space-y-4">
          <div className="inline-block p-3 bg-primary/10 rounded-full">
            <Store className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white">
            Post your first deal free
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            We review it, it goes live with its own page and QR code, and customers show the pass at
            your counter.
          </p>
          <div className="pt-2">
            <a href="/post">
              <Button data-umami-event="Post a deal" size="lg" className="font-bold">
                Post a deal
              </Button>
            </a>
          </div>
        </header>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold">What it costs today</h2>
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
                A person checks every deal before it goes live, so listings stay family-safe and honest.
                Most reviews are quick. You will hear from us when your deal is approved.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Ticket className="w-5 h-5 text-primary" /> What a pass looks like
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                A pass is a coupon code with a QR code, shown on the shopper's phone at your counter. It
                carries the deal details, the dates it is valid and any conditions.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-3">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Ticket className="w-5 h-5 text-primary" /> How redemption works
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                The shopper shows the coupon or QR code when they pay. You apply the discount and take
                payment directly. DealPass does not take a payment and is not part of the sale.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="pt-6 space-y-3">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" /> A counter card you can print
            </h2>
            <p className="text-gray-600 dark:text-gray-300">
              Print a counter card with a QR code that opens your deal on a phone. Put it on the counter,
              or in the window, so customers can grab the deal while they are with you.
            </p>
            <Link to="/for-businesses/counter-card">
              <Button
                data-umami-event="Counter card opened"
                variant="outline"
                className="font-semibold border-2"
              >
                Make a counter card
              </Button>
            </Link>
          </CardContent>
        </Card>

        <div className="flex flex-wrap justify-center gap-4">
          <a href="/post" className="text-primary font-medium hover:underline">Post a deal</a>
          <Link to="/how-it-works" className="text-primary font-medium hover:underline">How it works</Link>
          <Link to="/faq" className="text-primary font-medium hover:underline">FAQ</Link>
          <Link to="/contact" className="text-primary font-medium hover:underline flex items-center gap-1">
            <Share2 className="w-4 h-4" /> Contact us
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForBusinesses;
