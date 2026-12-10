import React from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Share2, MessageCircle, MessageSquare, Link2 } from 'lucide-react';
import { toast } from 'sonner';
import { stripTrackingFromSearch } from '@/lib/trackingParams';

interface ShareDealButtonProps {
  /** The deal page URL. Tracking parameters are removed before sharing. */
  url: string;
  title: string;
  className?: string;
}

/** The clean, shareable version of a URL (no ?ref= / utm_* tracking). */
const cleanShareUrl = (raw: string): string => {
  try {
    const parsed = new URL(raw, typeof window !== 'undefined' ? window.location.origin : 'https://dealpass.app');
    const kept = stripTrackingFromSearch(parsed.search);
    return `${parsed.origin}${parsed.pathname}${kept ? `?${kept}` : ''}`;
  } catch {
    return raw;
  }
};

/**
 * "Share this deal" for a live deal. Offers WhatsApp, SMS and a plain copy-link
 * action. Every action shares the clean URL (no tracking parameters), and each
 * carries a data-umami-event so we can count it without collecting any personal
 * data.
 */
const ShareDealButton: React.FC<ShareDealButtonProps> = ({ url, title, className }) => {
  const shareUrl = cleanShareUrl(url);
  const message = `${title} - on DealPass`;
  const encodedMessage = encodeURIComponent(`${message} ${shareUrl}`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" data-umami-event="Share deal" className={className}>
          <Share2 className="mr-2 h-4 w-4" /> Share this deal
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem asChild>
          <a
            href={`https://wa.me/?text=${encodedMessage}`}
            target="_blank"
            rel="noopener noreferrer"
            data-umami-event="Share deal"
          >
            <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={`sms:?&body=${encodedMessage}`} data-umami-event="Share deal">
            <MessageSquare className="mr-2 h-4 w-4" /> SMS
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleCopy} data-umami-event="Share deal">
          <Link2 className="mr-2 h-4 w-4" /> Copy link
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ShareDealButton;
