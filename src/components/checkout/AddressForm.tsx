'use client';

import React, { useEffect, useState } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { CheckoutFormData } from '@/lib/schemas/checkout';
import { Input } from '@/components/ui/Input';
import { Truck, MapPin, CreditCard, Banknote, CheckCircle2 } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { useAuth } from '@/hooks/useAuth';
import { calculateDeliveryFee } from '@/lib/delivery';

interface AddressFormProps {
  form: UseFormReturn<CheckoutFormData>;
  step?: 'location' | 'payment';
  onContinueToPayment?: () => void;
  onEditLocation?: () => void;
}

interface SavedAddressEntry {
  id: string;
  title?: string;
  name: string;
  phone: string;
  address: string;
  isDefault?: boolean;
}

export const AddressForm: React.FC<AddressFormProps> = ({
  form,
  step = 'location',
  onContinueToPayment,
  onEditLocation,
}) => {
  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = form;

  const { codEnabled, getSubtotal } = useCart();
  const { user } = useAuth();
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressEntry[]>([]);
  const selectedPaymentMethod = watch('paymentMethod');
  const watchedPincode = watch('pincode') || '';
  const isGift = watch('isGift');

  useEffect(() => {
    if (!codEnabled && selectedPaymentMethod === 'cod') {
      setValue('paymentMethod', 'razorpay');
    }
  }, [codEnabled, selectedPaymentMethod, setValue]);

  useEffect(() => {
    if (!user?.email) {
      setSavedAddresses([]);
      return;
    }
    try {
      const addrKey = `vishnu_addresses_${user.email.toLowerCase()}`;
      const stored = JSON.parse(localStorage.getItem(addrKey) || '[]');
      setSavedAddresses(Array.isArray(stored) ? stored : []);
    } catch {
      setSavedAddresses([]);
    }
  }, [user?.email]);

  const handleSelectSavedAddress = (addr: SavedAddressEntry) => {
    setValue('name', addr.name || user?.name || '', { shouldValidate: true });
    setValue('phone', addr.phone || '', { shouldValidate: true });
    if (user?.email) {
      setValue('email', user.email, { shouldValidate: true });
    }
    // Extract pincode if embedded at the end of formatted address string
    const pinMatch = addr.address.match(/(\d{6})\s*$/);
    if (pinMatch) {
      setValue('pincode', pinMatch[1], { shouldValidate: true });
    }
    setValue('line1', addr.address, { shouldValidate: true });
  };

  const subtotal = getSubtotal();
  const cleanPin = watchedPincode.trim();
  const deliveryEstimate = /^\d{6}$/.test(cleanPin)
    ? calculateDeliveryFee(cleanPin, subtotal)
    : null;

  if (step === 'payment') {
    return (
      <div className="space-y-6">
        {/* Confirmed Delivery Location Summary Card */}
        <div className="bg-white p-5 rounded-card border border-emerald-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brandBorder">
            <div className="flex items-center gap-2 text-sm font-bold text-brandText">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>1. Selected Delivery Location</span>
            </div>
            {onEditLocation && (
              <button
                type="button"
                onClick={onEditLocation}
                className="text-xs font-bold text-brandAccent hover:underline"
              >
                Change Location
              </button>
            )}
          </div>
          <div className="text-xs text-brandText2 space-y-1 leading-relaxed">
            <div className="font-bold text-brandText">
              {watch('name')} • {watch('phone')}
            </div>
            <div>
              {watch('line1')}
              {watch('line2') ? `, ${watch('line2')}` : ''}, {watch('city')}, {watch('state')} -{' '}
              <strong className="text-brandText">{cleanPin}</strong>
            </div>
            {deliveryEstimate && (
              <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-[11px]">
                <Truck className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {deliveryEstimate.deliveryType === 'BENGALURU_LOCAL'
                    ? 'Bengaluru Local Express · Est. 24 Hours'
                    : deliveryEstimate.deliveryType === 'MANGALURU_REGIONAL'
                    ? 'Coastal / Mangaluru Regional · Est. 1–2 Days'
                    : deliveryEstimate.deliveryType.startsWith('Free Shipping')
                    ? 'Free Pan-India Delivery Unlocked'
                    : 'Pan-India Surface Courier (Delhivery) · Est. 3–5 Days'}
                  {' • '}
                  <strong>{deliveryEstimate.fee === 0 ? 'FREE' : `₹${deliveryEstimate.fee}`}</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Payment Method (Unlocked after delivery location is selected) */}
        <div className="bg-white p-6 rounded-card border border-brandBorder shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-brandBorder font-bold text-sm text-brandText">
            <CreditCard className="w-4 h-4 text-brandAccent" />
            <span>2. Select Payment Method</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Razorpay Online */}
            <label
              className={`flex items-start gap-3 p-4 rounded-card border cursor-pointer transition-all ${
                selectedPaymentMethod === 'razorpay'
                  ? 'border-brandAccent bg-brandAccent-light/40 ring-1 ring-brandAccent'
                  : 'border-brandBorder bg-white hover:border-brandAccent/40'
              }`}
            >
              <input
                type="radio"
                value="razorpay"
                {...register('paymentMethod')}
                className="mt-1 text-brandAccent accent-brandAccent"
              />
              <div>
                <div className="flex items-center gap-1.5 font-bold text-xs text-brandText">
                  <span>Online Payment (Razorpay)</span>
                  <span className="text-[10px] bg-brandGreen text-white px-1.5 py-0.2 rounded">Recommended</span>
                </div>
                <p className="text-[11px] text-brandText2 mt-1">
                  UPI (GPay / PhonePe / Paytm), Credit &amp; Debit Cards, NetBanking.
                </p>
              </div>
            </label>

            {/* Cash on Delivery (Disabled by default until enabled) */}
            {codEnabled ? (
              <label
                className={`flex items-start gap-3 p-4 rounded-card border cursor-pointer transition-all ${
                  selectedPaymentMethod === 'cod'
                    ? 'border-brandAccent bg-brandAccent-light/40 ring-1 ring-brandAccent'
                    : 'border-brandBorder bg-white hover:border-brandAccent/40'
                }`}
              >
                <input
                  type="radio"
                  value="cod"
                  {...register('paymentMethod')}
                  className="mt-1 text-brandAccent accent-brandAccent"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-xs text-brandText">
                    <Banknote className="w-3.5 h-3.5 text-brandAccent" />
                    <span>Cash on Delivery (COD)</span>
                  </div>
                  <p className="text-[11px] text-brandText2 mt-1">
                    Pay in cash or UPI QR at your doorstep upon delivery.
                  </p>
                </div>
              </label>
            ) : (
              <div className="p-4 rounded-card border border-brandBorder bg-brandBg/80 text-xs text-brandText2 flex items-start gap-2.5 opacity-90">
                <Banknote className="w-4 h-4 text-brandText3 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-brandText">
                    <span>Cash on Delivery (COD)</span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      Not Yet Started
                    </span>
                  </div>
                  <p className="text-[11px] text-brandText3 mt-1 leading-relaxed">
                    Cash on Delivery is not yet started for online orders. Please pay securely via Prepaid UPI (GPay, PhonePe, Paytm), Cards, or NetBanking powered by Razorpay.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* User's Own Saved Address 1-Tap Selector */}
      {savedAddresses.length > 0 && (
        <div className="bg-amber-50/70 p-4 rounded-card border border-amber-200/80 space-y-2.5">
          <div className="text-xs font-bold text-brandText flex items-center justify-between">
            <span>⚡ 1-Tap Saved Address Fill</span>
            <span className="text-[10px] text-brandAccent font-semibold">Express Checkout</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {savedAddresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => handleSelectSavedAddress(addr)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-brandAccent hover:text-white text-brandText border border-brandBorder text-xs font-semibold transition-colors shadow-2xs"
              >
                {addr.title || 'Saved'} · {addr.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Section 1: Delivery Location & Address FIRST */}
      <div className="bg-white p-6 rounded-card border border-brandBorder shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-brandBorder">
          <div className="flex items-center gap-2 font-bold text-sm text-brandText">
            <MapPin className="w-4 h-4 text-brandAccent" />
            <span>1. Select Delivery Location</span>
          </div>
          <span className="text-[10px] font-semibold text-brandText3">Required before payment</span>
        </div>

        <div className="space-y-4">
          <Input
            label="Flat / House No. / Building Name / Street"
            placeholder="e.g. Flat 302, Sagar View Apts, Main Road"
            required
            {...register('line1')}
            error={errors.line1?.message}
          />

          <Input
            label="Landmark / Locality (Optional)"
            placeholder="e.g. Near Kadri Temple"
            {...register('line2')}
            error={errors.line2?.message}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Input
                label="City / Town"
                placeholder="e.g. Mangaluru"
                required
                {...register('city')}
                error={errors.city?.message}
              />
            </div>

            <div>
              <Input
                label="State"
                placeholder="e.g. Karnataka"
                required
                {...register('state')}
                error={errors.state?.message}
              />
            </div>

            <div>
              <Input
                label="PIN Code (6 digits)"
                placeholder="e.g. 575002"
                maxLength={6}
                required
                {...register('pincode')}
                error={errors.pincode?.message}
              />
            </div>
          </div>

          {deliveryEstimate ? (
            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {deliveryEstimate.deliveryType === 'BENGALURU_LOCAL'
                    ? 'Bengaluru Local Express · Est. 24 Hours'
                    : deliveryEstimate.deliveryType === 'MANGALURU_REGIONAL'
                    ? 'Coastal / Mangaluru Regional · Est. 1–2 Days'
                    : deliveryEstimate.deliveryType.startsWith('Free Shipping')
                    ? 'Eligible for Free Pan-India Delivery'
                    : 'Pan-India Surface Courier (Delhivery) · Est. 3–5 Days'}
                </span>
              </div>
              <span className="font-bold shrink-0">
                {deliveryEstimate.fee === 0 ? 'FREE' : `₹${deliveryEstimate.fee}`}
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/70 text-[11px] text-amber-900">
              Enter your 6-digit PIN code above to calculate exact delivery charges for your location before proceeding to checkout.
            </div>
          )}

          {/* Festive Gift Note & Custom Greeting Card Toggle */}
          <div className="pt-2 border-t border-brandBorder space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-brandText">
              <input
                type="checkbox"
                {...register('isGift')}
                className="w-4 h-4 rounded text-brandRed accent-brandRed"
              />
              <span>🎀 Sending this as a Gift? Add a FREE Personalized Mangalore Greeting Card</span>
            </label>

            {isGift && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                <label className="block text-[11px] font-bold text-brandText">
                  Personal Gift Note (Printed on a Heritage Greeting Card inside the box)
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  placeholder="e.g. Dear Amma & Appa, sending you fresh homemade flavours from Mangalore with lots of love!"
                  {...register('giftMessage')}
                  className="w-full px-3 py-2 text-xs bg-white border border-brandBorder rounded-button focus:outline-none focus:border-brandAccent"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Contact Information */}
      <div className="bg-white p-6 rounded-card border border-brandBorder shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-brandBorder font-bold text-sm text-brandText">
          <Truck className="w-4 h-4 text-brandAccent" />
          <span>2. Customer &amp; Contact Details</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Input
              label="Full Name"
              placeholder="Enter your full name"
              required
              {...register('name')}
              error={errors.name?.message}
            />
          </div>

          <div>
            <Input
              label="Mobile Number (10 Digits)"
              placeholder="10-digit mobile number"
              required
              maxLength={10}
              {...register('phone')}
              error={errors.phone?.message}
            />
          </div>

          <div>
            <Input
              label="Email Address (for order tracking & receipt)"
              type="email"
              placeholder="name@example.com"
              required
              {...register('email')}
              error={errors.email?.message}
            />
          </div>
        </div>
      </div>

      {onContinueToPayment && (
        <button
          type="button"
          onClick={onContinueToPayment}
          className="w-full py-3.5 px-6 rounded-button bg-brandAccent hover:bg-brandAccent-mid text-white font-bold text-sm shadow-md transition-all active:scale-[0.99]"
        >
          Confirm Delivery Location &amp; Continue to Checkout →
        </button>
      )}
    </div>
  );
};
