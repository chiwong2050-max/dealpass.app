import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { HelpCircle } from 'lucide-react';

const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: 'How do deals work?',
    answer:
      'Pick your city or area, browse deals by category, then open a deal to see the details, dates and conditions. When you unlock a deal you get a coupon or QR code to show at the business when you pay.',
  },
  {
    question: 'Do I buy the deal from DealPass?',
    answer:
      'No. DealPass is a discovery platform. Deals are listed by the merchants themselves, and any purchase, booking or redemption is made directly with the merchant. DealPass does not sell the products or services.',
  },
  {
    question: 'How much does it cost a business to post a deal?',
    answer:
      'Posting a deal is free today. We are not charging businesses to list right now. If that ever changes we will say so plainly on this site before any charge applies.',
  },
  {
    question: 'How does the review work when a business posts a deal?',
    answer:
      'Every deal is checked by a person before it goes live. We keep listings family-safe and honest, so most reviews are quick. A deal only appears on the site once it has been approved.',
  },
  {
    question: 'What does a DealPass pass look like?',
    answer:
      'A pass is a coupon code with a QR code, shown on your phone. It carries the deal details, the dates it is valid and any conditions, so the business can check it at the counter in seconds.',
  },
  {
    question: 'How does redemption work?',
    answer:
      'Open the deal and show the coupon or QR code when you pay. The business applies the discount and you pay them directly. DealPass does not take a payment and is not part of the sale.',
  },
  {
    question: 'Does DealPass use my current location?',
    answer:
      'No. You can always type a suburb or postcode and pick from a list. The "Near me" option only uses your device location if you tap it, and it is never the only way to search.',
  },
  {
    question: 'How do I report a problem with a deal?',
    answer:
      'Open the deal and tap "Report a problem". Choose a reason such as the deal has ended, the price or details look wrong, or it is a duplicate, and add an optional note. We review every report by hand and nothing changes until we have checked it.',
  },
  {
    question: 'Can I save deals for later?',
    answer:
      'Yes. Tap "Save" on any deal to keep it in My list. Your saved deals are kept on your own device only, so no account is needed, and you can remove items at any time.',
  },
  {
    question: 'How can I support DealPass?',
    answer:
      'You can support DealPass by sharing deals with friends and family, or by telling a local business about us. Thank you for helping local businesses.',
  },
];

const Faq = () => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Frequently asked questions - DealPass';
    // Embed FAQPage structured data on this page only, and remove it on leave.
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
    document.head.appendChild(script);
    return () => {
      document.head.removeChild(script);
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="container mx-auto p-4 min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-3xl mx-auto py-6">
        <div className="text-center mb-8">
          <div className="inline-block p-3 bg-primary/10 rounded-full mb-3">
            <HelpCircle className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">
            Frequently asked questions
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            How DealPass works, how to report a problem, and how to save deals.
          </p>
        </div>

        <Card>
          <CardContent className="pt-6">
            <Accordion type="single" collapsible className="w-full">
              {FAQ_ITEMS.map((item, index) => (
                <AccordionItem key={item.question} value={`faq-${index}`}>
                  <AccordionTrigger className="text-left text-lg font-medium">
                    {item.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-gray-600 dark:text-gray-300">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>

        <div className="mt-8 text-center">
          <Button asChild size="lg">
            <Link to="/offers">Browse deals</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Faq;
