import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ExternalLink, Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getTextSize, setTextSize, TEXT_SIZE_OPTIONS, type TextSize } from '@/lib/textSize';
import {
  getSavedDeals,
  removeSavedDeal,
  subscribeSavedDeals,
  type SavedDeal,
} from '@/lib/savedDeals';

/**
 * A calm round "Aa" control. It holds the reader text-size choice and the
 * visitor's saved deals (My list), all kept on this device only.
 */
const TextSizeControl = () => {
  const [size, setSize] = useState<TextSize>(() => getTextSize());
  const [saved, setSaved] = useState<SavedDeal[]>(() => getSavedDeals());

  useEffect(() => subscribeSavedDeals(() => setSaved(getSavedDeals())), []);

  const choose = (value: TextSize) => {
    setSize(value);
    setTextSize(value);
  };

  const shareDeal = async (deal: SavedDeal) => {
    try {
      if (navigator.share) {
        await navigator.share({ title: deal.title, url: deal.url });
      } else {
        await navigator.clipboard.writeText(deal.url);
        toast.success('Link copied');
      }
    } catch {
      /* the visitor dismissed the share sheet - nothing to do */
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Text size and My list"
          className="fixed left-4 bottom-24 md:bottom-6 z-40 h-[44px] w-[44px] rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg text-gray-800 dark:text-gray-100 font-bold text-sm flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          Aa
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-72 max-h-[70vh] overflow-y-auto">
        <div>
          <p className="text-sm font-semibold text-gray-900 dark:text-white">Text size</p>
          <div className="mt-2 grid grid-cols-4 gap-1">
            {TEXT_SIZE_OPTIONS.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={size === option.value ? 'default' : 'outline'}
                className="px-0"
                onClick={() => choose(option.value)}
                aria-pressed={size === option.value}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4 border-t pt-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-900 dark:text-white">My list</p>
            <Link
              to="/my-list"
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Share my list
            </Link>
          </div>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Kept on this device only.</p>

          {saved.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              No saved deals yet. Tap Save on a deal to keep it here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {saved.map((deal) => (
                <li
                  key={deal.id}
                  className="flex items-center gap-2 rounded-md border border-gray-100 dark:border-gray-800 p-2"
                >
                  {deal.imageUrl ? (
                    <img
                      src={deal.imageUrl}
                      alt=""
                      className="h-9 w-9 flex-shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="h-9 w-9 flex-shrink-0 rounded bg-gray-100 dark:bg-gray-800" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm text-gray-800 dark:text-gray-200">
                    {deal.title}
                  </span>
                  <Link
                    to={`/offers/${deal.id}`}
                    aria-label={`Open ${deal.title}`}
                    className="text-gray-500 hover:text-blue-600 dark:text-gray-400"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Share ${deal.title}`}
                    className="text-gray-500 hover:text-blue-600 dark:text-gray-400"
                    onClick={() => shareDeal(deal)}
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${deal.title}`}
                    className="text-gray-500 hover:text-red-600 dark:text-gray-400"
                    onClick={() => removeSavedDeal(deal.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default TextSizeControl;
