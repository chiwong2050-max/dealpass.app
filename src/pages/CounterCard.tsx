import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Printer, QrCode } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

type PaperSize = 'A5' | 'A4';

// Build a printable counter card with a QR code that opens the business's own
// deal page. Everything is generated in the browser with the QR library that is
// already in the project (qrcode) - nothing is uploaded.
const CounterCard = () => {
  const [searchParams] = useSearchParams();
  const [dealUrl, setDealUrl] = useState('');
  const [headline, setHeadline] = useState('Scan to get our deal on your phone');
  const [size, setSize] = useState<PaperSize>('A5');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Default the deal link to a ?deal= value (a real deal page) or the site home.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Printable counter card - DealPass';
    const fromQuery = searchParams.get('deal');
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    setDealUrl(fromQuery ? (fromQuery.startsWith('http') ? fromQuery : `${origin}${fromQuery.startsWith('/') ? '' : '/'}${fromQuery}`) : `${origin}/offers`);
    return () => {
      document.title = previousTitle;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolvedUrl = useMemo(() => {
    const value = dealUrl.trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}${value.startsWith('/') ? '' : '/'}${value}`;
  }, [dealUrl]);

  useEffect(() => {
    let cancelled = false;
    if (!resolvedUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(resolvedUrl, { width: 480, margin: 1, errorCorrectionLevel: 'M' })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setError('We could not build the QR code. Please check the deal link and try again.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedUrl]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4">
      {/* Print rules: only the card is printed, on a single page. */}
      <style>{`
        @media print {
          @page { size: ${size}; margin: 8mm; }
          body * { visibility: hidden; }
          #counter-card, #counter-card * { visibility: visible; }
          #counter-card { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="max-w-3xl mx-auto space-y-8 no-print">
        <header className="text-center space-y-3">
          <div className="inline-block p-3 bg-primary/10 rounded-full">
            <QrCode className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Printable counter card</h1>
          <p className="text-gray-600 dark:text-gray-300">
            Make a card with a QR code that opens your deal on a phone. Everything is made in your
            browser; nothing is uploaded.
          </p>
        </header>

        <Card>
          <CardContent className="pt-6 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="deal-url">Deal link (or your deal code)</Label>
              <Input
                id="deal-url"
                value={dealUrl}
                onChange={(e) => setDealUrl(e.target.value)}
                placeholder="https://dealpass.app/deal/your-deal"
              />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Check the QR code opens the right deal on a phone before you print.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="headline">Headline on the card</Label>
              <Input id="headline" value={headline} onChange={(e) => setHeadline(e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label>Paper size</Label>
              <div className="flex gap-3">
                {(['A5', 'A4'] as PaperSize[]).map((option) => (
                  <Button
                    key={option}
                    type="button"
                    variant={size === option ? 'default' : 'outline'}
                    onClick={() => setSize(option)}
                  >
                    {option}
                  </Button>
                ))}
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <Button data-umami-event="Counter card opened" onClick={() => window.print()} className="font-bold">
              <Printer className="w-4 h-4 mr-2" /> Print counter card
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* The printable card itself. */}
      <div
        id="counter-card"
        className="mx-auto mt-8 bg-white text-gray-900 rounded-2xl border-4 border-gray-900 p-10 text-center"
        style={{ maxWidth: size === 'A5' ? '148mm' : '210mm' }}
      >
        <p className="text-3xl font-extrabold leading-tight">{headline}</p>
        <div className="my-6 flex items-center justify-center min-h-[220px]">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR code that opens the deal"
              width={220}
              height={220}
              className="w-[220px] h-[220px]"
            />
          ) : (
            <Loader2 className="w-8 h-8 animate-spin text-gray-400" aria-label="Building QR code" />
          )}
        </div>
        <p className="text-xl font-bold">DealPass</p>
        <p className="text-sm text-gray-600 break-all">{resolvedUrl}</p>
      </div>
    </div>
  );
};

export default CounterCard;
