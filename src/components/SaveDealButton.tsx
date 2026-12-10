import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import { toast } from 'sonner';
import {
  getSavedDeals,
  subscribeSavedDeals,
  toggleSavedDeal,
  type SavedDeal,
} from '@/lib/savedDeals';

interface SaveDealButtonProps {
  deal: SavedDeal;
  className?: string;
}

/**
 * "Save" / "Saved" toggle for a single deal. The deal is kept on this device
 * only, so the visitor does not need an account.
 */
const SaveDealButton: React.FC<SaveDealButtonProps> = ({ deal, className }) => {
  const [saved, setSaved] = useState(() => getSavedDeals().some((item) => item.id === deal.id));

  useEffect(
    () => subscribeSavedDeals(() => setSaved(getSavedDeals().some((item) => item.id === deal.id))),
    [deal.id],
  );

  const handleClick = () => {
    const nowSaved = toggleSavedDeal(deal);
    setSaved(nowSaved);
    toast.success(nowSaved ? 'Saved to My list' : 'Removed from My list');
  };

  return (
    <Button
      type="button"
      variant={saved ? 'secondary' : 'outline'}
      onClick={handleClick}
      className={className}
      aria-pressed={saved}
      data-umami-event="Save deal"
    >
      {saved ? (
        <BookmarkCheck className="mr-2 h-4 w-4" />
      ) : (
        <Bookmark className="mr-2 h-4 w-4" />
      )}
      {saved ? 'Saved' : 'Save'}
    </Button>
  );
};

export default SaveDealButton;
