import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Store, ShoppingBag, CheckCircle2 } from "lucide-react";

// Kept in step with the server-rendered home FAQ and its FAQPage data.
const HOME_FAQ_ITEMS = [1, 2, 3, 4, 5, 6];

// The home page leads with the business side, because DealPass only works when
// local businesses post deals. The shopper entry is the secondary button.
const Index = () => {
  const { isAuthenticated } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">

      <div className="px-4 space-y-12 pb-8">

          {/* 1. BUSINESS HERO - one solid main button (Post a deal) */}
          <div className="text-center pt-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-2xl mx-auto">
              <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider text-sm">
                  <Store className="w-4 h-4" /> {t('homepage.business_eyebrow')}
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white leading-tight tracking-tight">
                  {t('homepage.hero_title')}
              </h1>
              <p className="text-xl text-gray-500 max-w-xl mx-auto leading-relaxed">
                  {t('homepage.hero_subtitle')}
              </p>

              <div className="flex flex-col items-center gap-3 pt-2">
                  <Button
                      asChild
                      data-umami-event="Post a deal"
                      className="w-full max-w-sm h-14 text-xl font-bold shadow-xl shadow-blue-200 dark:shadow-none rounded-full bg-blue-600 hover:bg-blue-700 transition-transform active:scale-95"
                  >
                      <a href="/post">{t('homepage.post_deal')}</a>
                  </Button>
                  <Link to="/offers" className="w-full max-w-sm">
                      <Button
                          data-umami-event="Find deals near me"
                          variant="outline"
                          className="w-full h-12 text-lg font-semibold rounded-full border-2"
                      >
                          {t('homepage.find_deals')}
                      </Button>
                  </Link>
              </div>
          </div>

          {/* 2. PLAIN STEPS - businesses and shoppers side by side */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8">
                  <h2 className="text-2xl font-bold mb-6">{t('homepage.for_businesses')}</h2>
                  <ol className="space-y-4">
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">1</span>
                          <span><strong>{t('homepage.biz_step_1_title')}</strong>{t('homepage.biz_step_1_text')}</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">2</span>
                          <span><strong>{t('homepage.biz_step_2_title')}</strong>{t('homepage.biz_step_2_text')}</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">3</span>
                          <span><strong>{t('homepage.biz_step_3_title')}</strong>{t('homepage.biz_step_3_text')}</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">4</span>
                          <span><strong>{t('homepage.biz_step_4_title')}</strong>{t('homepage.biz_step_4_text')}</span>
                      </li>
                  </ol>
                  <Button asChild data-umami-event="Post a deal" className="mt-6 font-bold">
                      <a href="/post">{t('homepage.post_deal')}</a>
                  </Button>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8">
                  <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                      <ShoppingBag className="w-6 h-6" /> {t('homepage.for_shoppers')}
                  </h2>
                  <ol className="space-y-4">
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">1</span>
                          <span><strong>{t('homepage.shop_step_1_title')}</strong>{t('homepage.shop_step_1_text')}</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">2</span>
                          <span><strong>{t('homepage.shop_step_2_title')}</strong>{t('homepage.shop_step_2_text')}</span>
                      </li>
                      <li className="flex items-start gap-3">
                          <span className="w-8 h-8 shrink-0 bg-white dark:bg-gray-700 rounded-full flex items-center justify-center font-bold shadow-sm">3</span>
                          <span><strong>{t('homepage.shop_step_3_title')}</strong>{t('homepage.shop_step_3_text')}</span>
                      </li>
                  </ol>
                  <Link to="/offers" className="inline-block mt-6">
                      <Button data-umami-event="Find deals near me" variant="outline" className="font-semibold border-2">
                          {t('homepage.find_deals')}
                      </Button>
                  </Link>
              </div>
          </div>

          {/* 3. CATEGORY PILLS (Big Touch Targets) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
              <Link to="/offers?category=Food" className="group bg-orange-50 dark:bg-orange-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-orange-100 transition-all border border-transparent hover:border-orange-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🍔</span>
                  <span className="font-bold text-orange-900 dark:text-orange-100">{t('homepage.category_eat')}</span>
              </Link>
              <Link to="/offers?category=Fun" className="group bg-purple-50 dark:bg-purple-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-purple-100 transition-all border border-transparent hover:border-purple-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🎟️</span>
                  <span className="font-bold text-purple-900 dark:text-purple-100">{t('homepage.category_fun')}</span>
              </Link>
              <Link to="/offers?category=Spa" className="group bg-pink-50 dark:bg-pink-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-pink-100 transition-all border border-transparent hover:border-pink-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">💆‍♀️</span>
                  <span className="font-bold text-pink-900 dark:text-pink-100">{t('homepage.category_spa')}</span>
              </Link>
              <Link to="/offers?category=Services" className="group bg-blue-50 dark:bg-blue-900/20 p-6 rounded-2xl flex flex-col items-center justify-center text-center hover:bg-blue-100 transition-all border border-transparent hover:border-blue-200">
                  <span className="text-4xl mb-3 group-hover:scale-110 transition-transform">🔧</span>
                  <span className="font-bold text-blue-900 dark:text-blue-100">{t('homepage.category_services')}</span>
              </Link>
          </div>

          {/* 4. WHAT DEALPASS IS - plain editorial copy for shoppers and businesses */}
          <section className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-8 max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-4">{t('homepage.what_title')}</h2>
              <div className="space-y-4 text-gray-600 dark:text-gray-300 leading-relaxed">
                  <p>
                      {t('homepage.what_p1')}
                  </p>
                  <p>
                      {t('homepage.what_p2_before')}<Link to="/offers" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">{t('homepage.what_p2_link')}</Link>{t('homepage.what_p2_after')}
                  </p>
                  <p>
                      {t('homepage.what_p3_before')}<Link to="/how-it-works" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">{t('homepage.what_p3_how')}</Link>{t('homepage.what_p3_mid')}<Link to="/for-businesses" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">{t('homepage.what_p3_business')}</Link>{t('homepage.what_p3_or')}<Link to="/faq" className="text-blue-600 dark:text-blue-400 font-medium hover:underline">{t('homepage.what_p3_faq')}</Link>{t('homepage.what_p3_after')}
                  </p>
              </div>
          </section>

          {/* 5. FEATURE TILES - key live sections (Zone 2) -->
               These replace the extra top-level nav links that were moved out of the header. -->
               Per the 3-zone layout standard, each key section gets a visible tile
               on the homepage using the app's existing card/tile styles. */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
              <Link to="/for-businesses" className="group bg-green-50 dark:bg-green-900/20 p-4 rounded-xl flex flex-col items-center justify-center text-center hover:bg-green-100 transition-all border border-transparent hover:border-green-200">
                  <div className="w-8 h-8 bg-green-500/20 rounded-flex flex items-center justify-center text-green-600 text-xl mb-2">🏪</div>
                  <span className="font-bold text-green-900 dark:text-green-100">{t('homepage.for_businesses')}</span>
              </Link>
              <Link to="/post" className="group bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl flex flex-col items-center justify-center text-center hover:bg-blue-100 transition-all border border-transparent hover:border-blue-200">
                  <div className="w-8 h-8 bg-blue-500/20 rounded-flex flex items-center justify-center text-blue-600 text-xl mb-2">+</div>
                  <span className="font-bold text-blue-900 dark:text-blue-100">{t('homepage.post_deal')}</span>
              </Link>
          </div>
          <section className="bg-gray-900 dark:bg-black text-white rounded-3xl p-8 md:p-12 max-w-5xl mx-auto relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                  <div className="space-y-4 max-w-md">
                      <div className="flex items-center gap-2 text-blue-400 font-bold uppercase tracking-wider text-sm">
                          <Store className="w-4 h-4" /> {t('homepage.partner_eyebrow')}
                      </div>
                      <h2 className="text-3xl md:text-4xl font-bold">{t('homepage.partner_title')}</h2>
                      <p className="text-gray-400 text-lg">
                          {t('homepage.partner_subtitle')}
                      </p>
                      <ul className="space-y-3 pt-2">
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> {t('homepage.partner_bullet_1')}
                          </li>
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> {t('homepage.partner_bullet_2')}
                          </li>
                          <li className="flex items-center gap-3 text-gray-200">
                              <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> {t('homepage.partner_bullet_3')}
                          </li>
                      </ul>
                      <div className="flex flex-col sm:flex-row gap-4 pt-2">
                          <Button asChild data-umami-event="Post a deal" size="lg" className="bg-white text-gray-900 hover:bg-gray-100 font-bold w-full sm:w-auto">
                              <a href="/post">{t('homepage.post_deal')}</a>
                          </Button>
                          <Link to="/how-it-works">
                              <Button variant="outline" size="lg" className="border-gray-700 hover:bg-gray-800 text-white w-full sm:w-auto">
                                  {t('homepage.how_it_works')}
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
                              <p className="font-bold text-lg">{t('homepage.card_title')}</p>
                              <p className="text-sm text-gray-400">{t('homepage.card_subtitle')}</p>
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
              <h2 className="text-2xl font-bold mb-6">{t('homepage.faq_title')}</h2>
              <dl className="space-y-5">
                  {HOME_FAQ_ITEMS.map((n) => (
                      <div key={n}>
                          <dt className="font-semibold text-gray-900 dark:text-white">{t(`homepage.faq_q${n}`)}</dt>
                          <dd className="mt-1 text-gray-600 dark:text-gray-300">{t(`homepage.faq_a${n}`)}</dd>
                      </div>
                  ))}
              </dl>
              <Link to="/faq" className="inline-block mt-6 text-blue-600 dark:text-blue-400 font-medium hover:underline">
                  {t('homepage.all_faq')}
              </Link>
          </section>

          {/* 7. HELPFUL LINKS */}
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              <Link to="/how-it-works" className="hover:text-blue-600 font-medium">{t('homepage.how_it_works')}</Link>
              <Link to="/for-businesses" className="hover:text-blue-600 font-medium">{t('homepage.for_businesses')}</Link>
              <a href="/post" className="hover:text-blue-600 font-medium">{t('homepage.post_deal')}</a>
              <Link to="/faq" className="hover:text-blue-600 font-medium">{t('homepage.faq_title')}</Link>
              <Link to="/about" className="hover:text-blue-600 font-medium">{t('nav.about')}</Link>
          </div>

          {!isAuthenticated && (
              <div className="text-center pt-4">
                  <p className="text-gray-500 mb-4">{t('homepage.join_locals')}</p>
                  <Link to="/signup">
                      <Button variant="outline" className="w-full max-w-xs h-12 text-lg border-2">{t('homepage.create_account')}</Button>
                  </Link>
              </div>
          )}

      </div>
    </div>
  );
};

export default Index;
