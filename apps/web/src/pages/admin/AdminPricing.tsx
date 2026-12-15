import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';
import { formatPaise } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input, Label } from '../../components/ui/input';
import { Alert, LoadingState } from '../../components/ui/feedback';
import { Badge } from '../../components/ui/badge';

function paiseToRupees(paise: number): string {
  return (paise / 100).toString();
}
function rupeesToPaise(value: string): number {
  return Math.round(Number(value) * 100);
}

export function AdminPricing() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [delivery, setDelivery] = useState('');
  const [platformFee, setPlatformFee] = useState('');
  const [discount, setDiscount] = useState('');
  const [quantities, setQuantities] = useState<
    Array<{ id: string; label: string; quantityMl: number; isActive?: boolean }>
  >([]);
  const [current, setCurrent] = useState<{
    pricePerLitrePaise: number;
    deliveryChargePaise: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [toggleId, setToggleId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.adminPricing();
      setQuantities(data.quantities);
      if (data.priceConfig) {
        setCurrent({
          pricePerLitrePaise: data.priceConfig.pricePerLitrePaise,
          deliveryChargePaise: data.deliveryCharge?.chargePaise ?? 0,
        });
        setPrice(paiseToRupees(data.priceConfig.pricePerLitrePaise));
        setPlatformFee(paiseToRupees(data.priceConfig.platformFeePaise));
        setDiscount(paiseToRupees(data.priceConfig.promoDiscountPaise));
      }
      if (data.deliveryCharge) {
        setDelivery(paiseToRupees(data.deliveryCharge.chargePaise));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load pricing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const pricePaise = rupeesToPaise(price);
    const deliveryPaise = rupeesToPaise(delivery);
    if (!Number.isFinite(pricePaise) || pricePaise <= 0) {
      setError('Enter a valid price per litre greater than zero.');
      return;
    }
    if (!Number.isFinite(deliveryPaise) || deliveryPaise < 0) {
      setError('Enter a valid delivery charge (0 or more).');
      return;
    }
    setBusy(true);
    try {
      const res = await api.adminUpdatePricing({
        pricePerLitrePaise: pricePaise,
        deliveryChargePaise: deliveryPaise,
        platformFeePaise: rupeesToPaise(platformFee || '0'),
        promoDiscountPaise: rupeesToPaise(discount || '0'),
      });
      setCurrent({
        pricePerLitrePaise: res.priceConfig.pricePerLitrePaise,
        deliveryChargePaise: res.deliveryCharge.chargePaise,
      });
      setMessage('Pricing updated. New orders use the new configuration immediately.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update pricing.');
    } finally {
      setBusy(false);
    }
  };

  const toggleQuantity = async (id: string, next: boolean) => {
    setToggleId(id);
    setError(null);
    try {
      const { quantity } = await api.adminToggleQuantity(id, next);
      setQuantities((list) =>
        list.map((q) => (q.id === id ? { ...q, isActive: quantity.isActive } : q)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the quantity option.');
    } finally {
      setToggleId(null);
    }
  };

  if (loading) return <LoadingState label="Loading pricing…" />;

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="error" title="Pricing error">
          {error}
        </Alert>
      )}
      {message && <Alert variant="info">{message}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Current pricing</CardTitle>
          <CardDescription>
            {current
              ? `Price per litre ${formatPaise(current.pricePerLitrePaise)} · Delivery ${formatPaise(current.deliveryChargePaise)}`
              : 'No active price configuration.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="price">Price per litre (₹) *</Label>
              <Input
                id="price"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="delivery">Delivery charge (₹) *</Label>
              <Input
                id="delivery"
                inputMode="decimal"
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="platformFee">Platform fee (₹)</Label>
              <Input
                id="platformFee"
                inputMode="decimal"
                value={platformFee}
                onChange={(e) => setPlatformFee(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discount">Promo discount (₹)</Label>
              <Input
                id="discount"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save new price configuration'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quantity options</CardTitle>
          <CardDescription>Toggle which petrol quantities students can order.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {quantities.length === 0 && (
            <p className="text-sm text-brand-mocha">No quantity options configured.</p>
          )}
          {quantities.map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-brand-warm/40 px-4 py-3"
            >
              <div>
                <span className="font-medium">{q.label}</span>
                <span className="ml-2 text-sm text-brand-mocha">
                  {(q.quantityMl / 1000).toFixed(q.quantityMl % 1000 === 0 ? 0 : 2)} L
                </span>{' '}
                <Badge variant={q.isActive === false ? 'muted' : 'default'}>
                  {q.isActive === false ? 'Inactive' : 'Active'}
                </Badge>
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={toggleId === q.id}
                onClick={() => void toggleQuantity(q.id, q.isActive === false)}
              >
                {q.isActive === false ? 'Activate' : 'Deactivate'}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
