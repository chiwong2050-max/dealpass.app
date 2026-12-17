import React from 'react';
import { Link } from 'react-router-dom';
import { Store, Heart, Users, BookOpen, Shield, Coffee } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-gray-100 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 pt-12 pb-24 md:pb-12 px-6">
      <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
        
        {/* Col 1: Company */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">DealPass</h4>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li>
                <Link to="/about" className="hover:text-primary flex items-center gap-2">
                    About Us
                </Link>
            </li>
            <li>
                <Link to="/terms" className="hover:text-primary">
                    Terms of Service
                </Link>
            </li>
            <li>
                <Link to="/privacy" className="hover:text-primary">
                    Privacy Policy
                </Link>
            </li>
            <li>
                <Link to="/contact" className="hover:text-primary">
                    Contact Us
                </Link>
            </li>
          </ul>
        </div>

        {/* Col 2: For Business */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
             <Store className="w-4 h-4" /> Partners
          </h4>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <li>
                <Link to="/create-business" className="hover:text-primary font-medium text-blue-600 dark:text-blue-400">
                    Register Business
                </Link>
            </li>
          </ul>
        </div>

        {/* Col 3: Support */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">Support</h4>
          <p className="text-sm text-gray-500">
            Need help? Chat with our AI Concierge on the bottom right.
          </p>
          <a
            href="https://buymeacoffee.com/aussieloo?ref=dealpass"
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 text-sm font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
          >
            <Coffee className="w-4 h-4" /> Buy me a coffee
          </a>
          <div className="pt-2">
             <div className="flex items-center gap-2 text-xs text-gray-400">
                <Shield className="w-3 h-3" /> Secure Platform
             </div>
          </div>
        </div>

        {/* Col 4: Our other free apps */}
        <div className="space-y-4">
          <h4 className="font-bold text-gray-900 dark:text-white">Our other free apps</h4>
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

      {/* Related free apps - discreet courtesy cross-links to sister apps by the same publisher */}
      <nav
        aria-label="Related free apps"
        className="related-free-apps max-w-6xl mx-auto mt-12 pt-8 border-t border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400 leading-relaxed"
      >
        <span className="text-gray-400 dark:text-gray-500">Related free apps: </span>
        <a href="https://classifind.online/" className="underline hover:text-primary">
          ClassiFind — free classifieds in Australia
        </a>
        <span className="px-1 text-gray-300 dark:text-gray-600">·</span>
        <a href="https://listnear.app/" className="underline hover:text-primary">
          ListNear — free local classifieds
        </a>
        <span className="px-1 text-gray-300 dark:text-gray-600">·</span>
        <a href="https://eatzap.app/" className="underline hover:text-primary">
          EatZap — last-minute local food deals
        </a>
      </nav>

      <div className="max-w-6xl mx-auto mt-12 pt-8 border-t border-gray-200 dark:border-gray-800 text-center text-xs text-gray-400">
        <p>
          Deals are listed by merchants and used at your own risk. See the{' '}
          <Link to="/terms" className="underline hover:text-primary">
            Terms
          </Link>
          .
        </p>
        <p className="mt-2">&copy; {new Date().getFullYear()} DealPass. All rights reserved.</p>
        <p className="mt-2 text-gray-300 dark:text-gray-600">v{__APP_VERSION__}</p>
      </div>
    </footer>
  );
};

export default Footer;