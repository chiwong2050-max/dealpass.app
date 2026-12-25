import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Store, Heart, Users, BookOpen, Shield, Coffee } from 'lucide-react';
import { readSisterApps } from '@/lib/sisterApps';

const Footer = () => {
  const { t } = useTranslation();
  // Same-topic sister apps, injected server-side from the daily funnel feed
  // (see lib/sisterApps); falls back to the bundled links when the data block
  // is absent, so the row is never empty.
  const sisters = readSisterApps();
  return (
    <footer className="bg-gray-100 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 pt-12 pb-24 md:pb-12 px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
        
        {/* Col 1: Company */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">DealPass</h4>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li>
                <Link to="/about" className="hover:text-primary flex items-center gap-2">
                    {t('footer.about')}
                </Link>
            </li>
            <li>
                <Link to="/terms" className="hover:text-primary">
                    {t('footer.terms')}
                </Link>
            </li>
            <li>
                <Link to="/privacy" className="hover:text-primary">
                    {t('footer.privacy')}
                </Link>
            </li>
            <li>
                {/* Server-rendered policy page, so a plain anchor (as on the home page). */}
                <a href="/listing-policy/" className="hover:text-primary">
                    {t('footer.listing_policy')}
                </a>
            </li>
            <li>
                <Link to="/contact" className="hover:text-primary">
                    {t('footer.contact')}
                </Link>
            </li>
          </ul>
        </div>

        {/* Col 2: For Business */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
             <Store className="w-4 h-4" /> {t('footer.partners')}
          </h4>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li>
                <Link to="/create-business" className="hover:text-primary font-medium text-blue-600 dark:text-blue-400">
                    {t('footer.register_business')}
                </Link>
            </li>
          </ul>
        </div>

        {/* Col 3: Support */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">{t('footer.support')}</h4>
          <p className="text-sm text-gray-500">
            {t('footer.support_text')}
          </p>
          <a
            href="https://buymeacoffee.com/aussieloo?ref=dealpass"
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 text-sm font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
          >
            <Coffee className="w-4 h-4" /> {t('footer.buy_coffee')}
          </a>
          <div className="pt-2">
             <div className="flex items-center gap-2 text-xs text-gray-400">
                <Shield className="w-3 h-3" /> {t('footer.secure_platform')}
             </div>
          </div>
        </div>

        {/* Col 4: Our other free apps */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">{t('footer.other_apps')}</h4>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li>
                <a
                    href="https://listnear.app/?ref=dealpass"
                    target="_blank"
                    rel="noopener"
                    className="hover:text-primary"
                >
                    ListNear <span className="text-gray-400 dark:text-gray-500">— free classifieds</span>
                </a>
            </li>
            <li>
                <a
                    href="https://beatavo.com/?ref=dealpass"
                    target="_blank"
                    rel="noopener"
                    className="hover:text-primary"
                >
                    Beatavo
                </a>
            </li>
            <li>
                <a
                    href="https://localusa.app/?ref=dealpass"
                    target="_blank"
                    rel="noopener"
                    className="hover:text-primary"
                >
                    LocalUSA
                </a>
            </li>
            <li>
                <a
                    href="https://australiaweb.net/?ref=dealpass"
                    target="_blank"
                    rel="noopener"
                    className="hover:text-primary"
                >
                    Australia Web
                </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Related free apps - the daily same-topic sister list from the funnel
          feed, served inside the HTML so it needs no client fetch. Exactly one
          strip per page; never more than five links. */}
      <nav
        aria-label={t('footer.related_apps_label')}
        className="related-free-apps max-w-6xl mx-auto mt-12 pt-8 border-t border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400 leading-relaxed"
      >
        <span className="text-gray-400 dark:text-gray-500">{t('footer.related_apps')}: </span>
        {sisters.map((sister, index) => (
          <React.Fragment key={sister.url}>
            {index > 0 && <span className="px-1 text-gray-300 dark:text-gray-600">·</span>}
            <a href={sister.url} className="underline hover:text-primary">
              {sister.name} — {sister.desc}
            </a>
          </React.Fragment>
        ))}
      </nav>

      <div className="max-w-6xl mx-auto mt-12 pt-8 border-t border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
        <p>
          {t('footer.disclaimer')}{' '}
          <Link to="/terms" className="underline hover:text-primary">
            {t('footer.terms_link')}
          </Link>
          .
        </p>
        <p className="mt-2">&copy; {new Date().getFullYear()} DealPass. {t('footer.rights')}</p>
        <p className="mt-2 text-gray-300 dark:text-gray-600">v{__APP_VERSION__}</p>
      </div>
    </footer>
  );
};

export default Footer;