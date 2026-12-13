import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield, Lock, Mail, Cookie, Trash2, Megaphone, Globe } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const Privacy = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 pl-0 hover:pl-2 transition-all">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>

        <Card>
            <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-2xl">
                    <Shield className="h-6 w-6 text-primary" /> Privacy Policy
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-6 text-gray-700 dark:text-gray-300">

                <p>
                    DealPass is a family-friendly local deals platform. This page explains, in plain
                    language, what information we store, why we store it, and the choices you have.
                    We keep data collection to the minimum needed to run the service.
                </p>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Mail className="h-5 w-5 text-primary" /> 1. What we store
                    </h2>
                    <p>When you use DealPass we may store the following:</p>
                    <ul className="list-disc pl-6 mt-2 space-y-1">
                        <li><strong>Account details:</strong> your email address and your name.</li>
                        <li><strong>Login credentials:</strong> a securely hashed password (we never store your raw password).</li>
                        <li><strong>Business information:</strong> if you register a business, the business name, address, contact details and the offers you publish.</li>
                        <li><strong>Activity:</strong> the deals you unlock and the redemptions you make, so coupons can be verified and your history shown to you.</li>
                        <li><strong>Credits &amp; referrals:</strong> your credit balance and referral activity that powers the free-credits system.</li>
                    </ul>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Cookie className="h-5 w-5 text-primary" /> 2. Cookies and similar technologies
                    </h2>
                    <p>Here is what DealPass and its partners may store on your device, and why:</p>
                    <ul className="list-disc pl-6 mt-2 space-y-1">
                        <li><strong>Saved settings and favourites:</strong> your chosen region, language and the deals you save are kept in your browser storage, on your own device.</li>
                        <li><strong>Sign-in:</strong> a session token in your browser storage keeps you signed in between visits.</li>
                        <li><strong>Analytics:</strong> we use privacy-respecting, cookieless analytics that count page views in aggregate. It does not use cookies and does not identify you personally.</li>
                        <li><strong>Advertising:</strong> if you see advertising on DealPass, Google and its partners may set cookies or similar technologies to serve and measure ads, as described under "Advertising and cookies" below.</li>
                    </ul>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Megaphone className="h-5 w-5 text-primary" /> Advertising and cookies
                    </h2>
                    <p>
                        DealPass may show advertising, for example Google AdSense, and we will keep this page up to date.
                    </p>
                    <p className="mt-3">
                        Third-party vendors, including Google, use cookies and similar technologies to serve ads based
                        on your prior visits to this website or other websites.
                    </p>
                    <p className="mt-3">
                        Google's use of advertising cookies enables it and its partners to serve ads to you based on
                        your visits to this site and/or other sites on the Internet.
                    </p>
                    <p className="mt-3">
                        You can opt out of personalised advertising by visiting{' '}
                        <a href="https://adssettings.google.com" target="_blank" rel="noopener" className="text-blue-600 underline dark:text-blue-400">Google Ads Settings</a>. You can
                        also opt out of some third-party vendors' use of cookies for personalised advertising at{' '}
                        <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener" className="text-blue-600 underline dark:text-blue-400">aboutads.info/choices</a>, and{' '}
                        <a href="https://optout.networkadvertising.org" target="_blank" rel="noopener" className="text-blue-600 underline dark:text-blue-400">optout.networkadvertising.org</a> works
                        too. For more on how Google uses information from sites or apps that use its services, see{' '}
                        <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener" className="text-blue-600 underline dark:text-blue-400">How Google uses information from sites or apps that use our services</a>.
                    </p>
                    <p className="mt-3">
                        You can also block or delete cookies in your browser settings. Doing so may make some features,
                        such as saved items, work less well.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Globe className="h-5 w-5 text-primary" /> Visitors in the EEA, UK and Switzerland
                    </h2>
                    <p>
                        Where the law requires it, we only use advertising and cookies after you give consent. That means
                        visitors in the EEA, the UK and Switzerland are asked for consent before any advertising cookies
                        are set, and you can change or withdraw your consent at any time.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Lock className="h-5 w-5 text-primary" /> 3. How we use your data
                    </h2>
                    <p>
                        Your data is used only to operate the service: to authenticate you, to display your
                        offers and redemptions, to verify coupons with the business that issued them, and to
                        credit referrals. We do not sell or rent your personal data, and we do not share your
                        account details with advertisers. Advertising partners may set their own cookies as
                        described under "Advertising and cookies".
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                        <Trash2 className="h-5 w-5 text-primary" /> 4. Your choices
                    </h2>
                    <p>
                        You can request a copy of your data or ask us to delete your account at any time.
                        Deleting your account removes your personal details from our systems, subject to any
                        records we are legally required to keep (for example, completed redemption records).
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">5. Contact</h2>
                    <p>
                        Questions about this policy, advertising or your data? Email us at{' '}
                        <a href="mailto:support@dealpass.app" className="text-blue-600 underline dark:text-blue-400">support@dealpass.app</a>{' '}
                        or use our{' '}
                        <Link to="/contact" className="text-blue-600 underline dark:text-blue-400">contact page</Link>{' '}
                        and we will be happy to help.
                    </p>
                </section>

                <div className="pt-6 text-sm text-gray-500">
                    Last Updated: {new Date().toLocaleDateString()}
                </div>
            </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Privacy;
