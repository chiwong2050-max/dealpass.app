import React, { useRef, useState } from 'react';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Flag, Loader2 } from 'lucide-react';

interface ReportProblemPanelProps {
  offerId: string;
}

const REASONS: Array<{ value: string; label: string }> = [
  { value: 'ended', label: 'Deal has ended' },
  { value: 'wrong_details', label: 'Wrong price or details' },
  { value: 'duplicate', label: 'Duplicate' },
  { value: 'other', label: 'Something else' },
];

const MAX_NOTE = 500;
const THANK_YOU = "Thank you! We'll check this deal. Nothing changes until we have checked it.";

/**
 * A small "Report a problem" button that opens a tap-friendly panel. Reports go
 * to admin review only - nothing here changes or unpublishes the deal.
 */
const ReportProblemPanel: React.FC<ReportProblemPanelProps> = ({ offerId }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const openedAtRef = useRef<number>(0);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      // Fill time is measured from the moment the panel opens.
      openedAtRef.current = Date.now();
      setReason('');
      setNote('');
      setHoneypot('');
      setSent(false);
      setError('');
    }
  };

  const handleSubmit = async () => {
    if (!reason) {
      setError('Please choose a reason.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const elapsedMs = Date.now() - openedAtRef.current;
      const response = await api.post('/reports', {
        offerId,
        reason,
        note,
        elapsedMs,
        website: honeypot, // hidden honeypot field
      });
      setSent(true);
      setError('');
      void response;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-[44px] px-3 text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-100"
        onClick={() => handleOpenChange(true)}
      >
        <Flag className="mr-2 h-4 w-4" /> Report a problem
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report a problem</DialogTitle>
            <DialogDescription>
              Tell us what looks wrong with this deal. We review every report by hand.
            </DialogDescription>
          </DialogHeader>

          {sent ? (
            <div className="py-4">
              <p className="text-green-700 dark:text-green-400 font-medium">{THANK_YOU}</p>
              <Button className="mt-4 min-h-[44px] w-full text-base" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                {REASONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setReason(option.value)}
                    className={`min-h-[44px] w-full rounded-lg border px-4 py-3 text-left text-base transition-colors ${
                      reason === option.value
                        ? 'border-primary bg-primary/5 font-medium'
                        : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                    aria-pressed={reason === option.value}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <Label htmlFor="report-note">Add a note (optional)</Label>
                <Textarea
                  id="report-note"
                  value={note}
                  maxLength={MAX_NOTE}
                  rows={3}
                  placeholder="Please don't include personal details."
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-[88px] text-base"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Please don&rsquo;t include personal details. {note.length}/{MAX_NOTE}
                </p>
              </div>

              {/* Hidden honeypot: a real visitor never sees or fills this. */}
              <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                <label htmlFor="report-website">Website</label>
                <input
                  id="report-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

              <Button className="min-h-[44px] w-full text-base" onClick={handleSubmit} disabled={sending}>
                {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Send
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ReportProblemPanel;
