import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ExternalLink, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  getSavedDeals,
  removeSavedDeal,
  subscribeSavedDeals,
  type SavedDeal,
} from '@/lib/savedDeals';

/**
 * A noindex "Share my list" page. Saved deals are kept on this device only and
 * never uploaded, so this page deliberately stays out of search results.
 */
const ShareList = () => {
  const [saved, setSaved] = useState<SavedDeal[]>(() => getSavedDeals());

  useEffect(() => subscribeSavedDeals(() => setSaved(getSavedDeals())), []);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = 'My list - DealPass';
    return () => {
      document.head.removeChild(meta);
      document.title = previousTitle;
    };
  }, []);

  const shareList = async () => {
    const url = `${window.location.origin}/my-list`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My DealPass list', url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch {
      /* dismissed */
    }
  };

  return (
    <div className="container mx-auto p-4 min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My list</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Kept on this device only.</p>

        {saved.length > 0 && (
          <Button variant="outline" className="mt-4" onClick={shareList}>
            <Share2 className="mr-2 h-4 w-4" /> Share my list
          </Button>
        )}

        {saved.length === 0 ? (
          <Card className="mt-6">
            <CardContent className="py-12 text-center">
              <p className="text-lg font-medium text-gray-800 dark:text-gray-200">
                No saved deals yet.
              </p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Tap Save on any deal to keep it here.
              </p>
              <Button asChild className="mt-4">
                <Link to="/offers">Browse deals</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <ul className="mt-6 space-y-3">
            {saved.map((deal) => (
              <li key={deal.id}>
                <Card>
                  <CardContent className="flex items-center gap-3 p-3">
                    {deal.imageUrl ? (
                      <img
                        src={deal.imageUrl}
                        alt=""
                        className="h-14 w-14 flex-shrink-0 rounded object-cover"
                      />
                    ) : (
                      <div className="h-14 w-14 flex-shrink-0 rounded bg-gray-100 dark:bg-gray-800" />
                    )}
                    <span className="min-w-0 flex-1 font-medium text-gray-800 dark:text-gray-200">
                      {deal.title}
                    </span>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/offers/${deal.id}`}>
                        <ExternalLink className="mr-1 h-4 w-4" /> Open
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Share ${deal.title}`}
                      onClick={async () => {
                        try {
                          if (navigator.share) {
                            await navigator.share({ title: deal.title, url: deal.url });
                          } else {
                            await navigator.clipboard.writeText(deal.url);
                            toast.success('Link copied');
                          }
                        } catch {
                          /* dismissed */
                        }
                      }}
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${deal.title}`}
                      onClick={() => removeSavedDeal(deal.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ShareList;
