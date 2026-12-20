import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Store, ShoppingBag, CheckCircle2 } from "lucide-react";

// Kept in step with the server-rendered home FAQ and its FAQPage data.
const HOME_FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: 'What is DealPass?',
    answer:
      'DealPass is a local deals site. Shoppers browse deals from nearby businesses, and local businesses post deals for free today. We review each deal by hand before it goes live.',
  },
  {
    question: 'How do I find deals near me?',
    answer:
      'Open the deals page and type your suburb or postcode, or pick a city from the list. You can also tap Near me if you want to use your device location. Then browse by category and open any deal to see the details, dates and conditions.',
  },
  {
    question: 'How much does it cost a business to post a deal?',
    answer:
      'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly on the site before any charge applies.',
  },
  {
    question: 'Do I pay DealPass or the business?',
    answer:
      'You pay the business directly. DealPass is a discovery platform and does not sell the products or services, take a payment, or take part in the sale.',
  },
  {
    question: 'How do I redeem a deal?',
    answer:
      'Open the deal and show the coupon or QR code on your phone when you pay. The business applies the discount and checks the pass at the counter.',
  },
  {
    question: 'Can I save deals for later?',
    answer:
      'Yes. Tap Save on any deal to keep it in My list. Saved deals stay on your own device, so no account is needed, and you can remove them at any time.',
  },
];

// The home page leads with the business side, because DealPass only works when
// local businesses post deals. The shopper entry is the secondary button.
const Index = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">

      <main className="px-4 space-y-12 pb-8">

          {/* 1. BUSINESS HERO - one solid main button (Post a deal) */}
          <div className="text-center pt-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-2xl mx-auto">
              <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider text-sm">
                  <Store className="w-4 h-4" /> For local business
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white leading-tight tracking-tight">
                  Post your first deal free
              </h1>
              <p className="text-xl text-gray-500 max-w-xl mx-auto leading-relaxed">
                  Local businesses post a deal on DealPass for free. We review it, it goes live, and
                  customers show a pass on their phone. DealPass does not sell anything - you pay the
                  business directly.
              </p>

              <div className="flex flex-col items-center gap-3 pt-2">
                  <Button
                      asChild
                      data-umami-event="Post a deal"
                      className="w-full max-w-sm h-14 text-xl font-bold shadow-xl shadow-blue-200 dark:shadow-none rounded-full bg-blue-600 hover:bg-blue-700 transition-transform active:scale-95"
                  >
                      <a href="/post">Post a deal</a>
                  </Button>
                  <Link to="/offers" className="w-full max-w-sm">
                      <Button
                          data-umami-event="Find deals near me"
                          variant="outline"
                          className="w-full h-12 text-lg font-semibold rounded-full border-2"
                      >
                          Find deals near me
                      </Button>
                  </Link>
              </div>
          </div>

          {/* 2. PLAIN STEPS - businesses and shoppers side by side */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8">
                  <h2 className="text-2xl font-bold mb-6">For businesses</h2>
                  <ol className="space-y-4">
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">1</span>
                          <span><strong>Post a deal</strong> - free today.</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">2</span>
                          <span><strong>We review it</strong> by hand.</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">3</span>
                          <span><strong>It goes live</strong> on DealPass.</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">4</span>
                          <span><strong>Customers show the pass</strong> at your counter.</span>
                      </li>
                  </ol>
                  <Button asChild data-umami-event="Post a deal" className="mt-6 font-bold">
                      <a href="/post">Post a deal</a>
                  </Button>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8">
                  <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                      <ShoppingBag className="w-6 h-6" /> For shoppers
                  </h2>
                  <ol className="space-y-4">
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">1</span>
                          <span><strong>Find deals near you</strong> by suburb or postcode.</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">2</span>
                          <span><strong>Save the deal</strong> to your pass.</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">3</span>
                          <span><strong>Show it</strong> at the business when you pay.</span>
                      </li>
                  </ol>
                  <Link to="/offers" className="inline-block mt-6">
                      <Button data-umami-event="Find deals near me" variant="outline" className="font-semibold border-2">
                          Find deals near me
                      </Button>
                  </Link>
              </div>
          </div>

          {/* 3. CATEGORY PILLS (Big Touch Targets) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
              <Link to="/offers?category=Food" className="group bg-orange-50 dark:bg-orange-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-orange-100 transition-all border border-transparent hover:border-orange-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🍔</span>
                  <span className="font-bold text-orange-900 dark:text-orange-100">Eat & Drink</span>
              </Link>
              <Link to="/offers?category=Fun" className="group bg-purple-50 dark:bg-purple-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-purple-100 transition-all border border-transparent hover:border-purple-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🎟️</span>
                  <span className="font-bold text-purple-900 dark:text-purple-100">Fun & Activities</span>
              </Link>
              <Link to="/offers?category=Spa" className="group bg-pink-50 dark:bg-pink-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-pink-100 transition-all border border-transparent hover:border-pink-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">💆‍♀️</span>
                  <span className="font-bold text-pink-900 dark:text-pink-100">Beauty & Spa</span>
              </Link>
              <Link to="/offers?category=Services" className="group bg-blue-50 dark:bg-blue-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-blue-100 transition-all border border-transparent hover:border-blue-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🔧</span>
                  <span className="font-bold text-blue-900 dark:text-blue-100">Services</span>
              </Link>
          </div>

          {/* 4. WHAT DEALPASS IS - plain editorial copy for shoppers and businesses */}
          <section className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8 max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-4">What is DealPass?</h2>
              <div className="space-y-4 text-gray-600 dark:text-gray-300 leading-relaxed">
                  <p>
                      DealPass is a local deals site that brings shoppers and small businesses together.
                      Shoppers can browse offers from nearby restaurants, cafes, salons, studios and shops,
                      while local businesses get a simple way to fill quiet times and meet new customers.
                      Every deal is posted by the business itself and checked by a person before it
                      appears on the site.
                  </p>
                  <p>
                      Finding a deal is easy. Open the <Link to="/offers" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">deals page</Link>,
                      type your suburb or postcode, or pick a city from the list, then browse by category.
                      Each deal page shows what is included, when it is valid and any conditions, so you
                      know what to expect before you visit. When you are ready, show the pass on your
                      phone at the counter.
                  </p>
                  <p>
                      If you run a local business, you can post a deal free today. Add the details, we
                      review it by hand, and it goes live with its own page and QR code. Customers redeem
                      it at your counter, and you keep control of your offer. Read{' '}
                      <Link to="/how-it-works" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">how it works</Link>, see the{' '}
                      <Link to="/for-businesses" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">business page</Link>, or check the{' '}
                      <Link to="/faq" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">FAQ</Link>.
                  </p>
              </div>
          </section>

          {/* 5. BUSINESS PARTNER SECTION */}
          <section className="bg-gray-900 dark:bg-black text-white rounded-3xl p-8 md:p-12 max-w-5xl mx-auto relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                  <div className="space-y-4 max-w-md">
                      <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-wider text-sm">
                          <Store className="w-4 h-4" /> For Local Business
                      </div>
                      <h2 className="text-3xl md:text-4xl font-bold">Fill your quiet times.</h2>
                      <p className="text-gray-400 text-lg">
                          Post a deal for your off-peak times. Customers redeem it on their phone at your
                          counter, and you pay nothing to list today.
                      </p>
                      <ul className="space-y-3 pt-2">
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> Free to list today
                          </li>
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> Every deal reviewed by hand
                          </li>
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> Simple QR redemption
                          </li>
                      </ul>
                      <div className="flex flex-col sm:flex-row gap-4 pt-2">
                          <Button asChild data-umami-event="Post a deal" size="lg" className="bg-white text-gray-900 hover:bg-gray-100 font-bold w-full sm:w-auto">
                              <a href="/post">Post a deal</a>
                          </Button>
                          <Link to="/how-it-works">
                              <Button variant="outline" size="lg" className="border-gray-700 hover:bg-gray-800 text-white w-full sm:w-auto">
                                  How it works
                              </Button>
                          </Link>
                      </div>
                  </div>

                  <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-2xl transform rotate-3 hover:rotate-0 transition-transform duration-500">
                      <div className="flex items-center gap-4 mb-4 border-b border-gray-700 pb-4">
                          <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center">
                              <Store className="w-6 h-6 text-green-500" />
                          </div>
                          <div>
                              <p className="font-bold text-lg">Your first deal</p>
                              <p className="text-sm text-gray-400">Post it free today</p>
                          </div>
                      </div>
                      <div className="space-y-2">
                          <div className="h-2 bg-gray-700 rounded-full w-48"></div>
                          <div className="h-2 bg-gray-700 rounded-full w-32"></div>
                      </div>
                  </div>
              </div>
          </section>

          {/* 6. HOME FAQ - the same questions carry FAQPage data on the server */}
          <section className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8 max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-6">Frequently asked questions</h2>
              <dl className="space-y-5">
                  {HOME_FAQ_ITEMS.map((item) => (
                      <div key={item.question}>
                          <dt className="font-semibold text-gray-900 dark:text-white">{item.question}</dt>
                          <dd className="mt-1 text-gray-600 dark:text-gray-300">{item.answer}</dd>
                      </div>
                  ))}
              </dl>
              <Link to="/faq" className="inline-block mt-6 text-blue-600 dark:text-blue-400 font-medium hover:underline">
                  See all frequently asked questions
              </Link>
          </section>

          {/* 7. HELPFUL LINKS */}
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              <Link to="/how-it-works" className="hover:text-blue-600 font-medium">How it works</Link>
              <Link to="/for-businesses" className="hover:text-blue-600 font-medium">For businesses</Link>
              <a href="/post" className="hover:text-blue-600 font-medium">Post a deal</a>
              <Link to="/faq" className="hover:text-blue-600 font-medium">FAQ</Link>
              <Link to="/about" className="hover:text-blue-600 font-medium">About</Link>
          </div>

          {!isAuthenticated && (
              <div className="text-center pt-4">
                  <p className="text-gray-500 mb-4">Join locals saving money near you.</p>
                  <Link to="/signup">
                      <Button variant="outline" className="w-full max-w-xs h-12 text-lg border-2">Create Free Account</Button>
                  </Link>
              </div>
          )}

      </main>
    </div>
  );
};

export default Index;
