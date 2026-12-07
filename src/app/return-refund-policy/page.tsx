import React from 'react';
import Link from 'next/link';
import { RotateCcw, ShieldCheck, Video, Clock, ChevronRight, AlertCircle } from 'lucide-react';

export const metadata = {
  title: 'Return, Replacement & Refund Policy | Vishnu Home Products',
  description:
    '48-Hour damaged or wrong item replacement policy and refund timelines for Vishnu Home Products.',
};

export default function ReturnRefundPolicyPage() {
  return (
    <div className="bg-brandBg min-h-screen py-10">
      <div className="max-w-4xl mx-auto px-4 space-y-6">
        <nav className="flex items-center gap-2 text-xs text-brandText3">
          <Link href="/" className="hover:text-brandAccent">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-brandText font-semibold">Return, Replacement &amp; Refund Policy</span>
        </nav>

        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-brandBorder shadow-sm space-y-6">
          <div className="border-b border-brandBorder pb-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brandAccent uppercase tracking-wider mb-1">
              <RotateCcw className="w-4 h-4" />
              Customer Buyer Protection
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-brandText">
              Return, Replacement &amp; Refund Policy
            </h1>
            <p className="text-xs text-brandText3 mt-1">
              Last Updated: December 2026 • Food Safety &amp; Buyer Protection Standards
            </p>
          </div>

          {/* Key Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-brandBg border border-brandBorder">
              <Clock className="w-5 h-5 text-brandAccent mb-1.5" />
              <div className="text-xs font-bold text-brandText">48-Hour Reporting Window</div>
              <p className="text-[11px] text-brandText2 mt-0.5">
                Any transit damage, leakage, missing item, or wrong product must be reported within <strong>48 hours of delivery</strong>.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <Video className="w-5 h-5 text-emerald-700 mb-1.5" />
              <div className="text-xs font-bold text-emerald-900">Unboxing Video Required</div>
              <p className="text-[11px] text-emerald-800 mt-0.5">
                A continuous, unedited <strong>360° unboxing video</strong> of the package being opened is mandatory for replacement or refund approval.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-brandBg border border-brandBorder">
              <ShieldCheck className="w-5 h-5 text-brandAccent mb-1.5" />
              <div className="text-xs font-bold text-brandText">Prepaid Refund Timelines</div>
              <p className="text-[11px] text-brandText2 mt-0.5">
                UPI/Wallets: <strong>2–4 days</strong> • NetBanking: <strong>5–6 days</strong> • Cards: <strong>5–7 business days</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-brandText2 leading-relaxed">
            <section className="space-y-1.5">
              <h2 className="font-bold text-base text-brandText">1. Return &amp; Replacement Eligibility</h2>
              <p>
                Because pickles, thokkus, snacks, spices, and coastal food items are fresh consumables, items are eligible for a <strong>Free Replacement or Refund only if reported within 48 hours of delivery</strong> under the following conditions:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Jar or sealed outer package arrived broken, leaked, or physically damaged during courier transit.</li>
                <li>Wrong product, incorrect weight variant, or missing item compared to your invoice.</li>
                <li>Package remains unused with its original internal seal and tags intact (for wrong items).</li>
              </ul>
            </section>

            <section className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1.5">
              <h2 className="font-bold text-sm text-brandText flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-brandAccent" />
                <span>2. Non-Returnable Items &amp; Strict Food Safety Policy</span>
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-xs">
                <li><strong>Opened Food Consumables:</strong> Pickles, thokkus, snacks, oils, and spices cannot be returned once their seal is broken.</li>
                <li><strong>No Unboxing Video / Late Claims:</strong> Claims submitted after 48 hours of delivery or without an unedited parcel-opening video cannot be approved.</li>
                <li><strong>Flash / Clearance Sales:</strong> Items purchased during special clearance offers are final unless damaged in transit.</li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-base text-brandText">3. How to Report a Damaged or Wrong Parcel</h2>
              <ol className="list-decimal pl-5 space-y-1">
                <li>
                  Share your <strong>Order ID</strong>, a photo of the invoice, and the continuous <strong>unboxing video</strong> on WhatsApp at{' '}
                  <a href="https://wa.me/918310229876" className="text-brandAccent font-semibold underline">
                    +91 83102 29876
                  </a>{' '}
                  or email{' '}
                  <a href="mailto:vishnuhomeproduct@gmail.com" className="text-brandAccent font-semibold underline">
                    vishnuhomeproduct@gmail.com
                  </a>
                  .
                </li>
                <li>
                  Our team reviews the evidence within <strong>3–5 business days</strong> (for returned wrong items after QC) or approves instant replacement dispatch.
                </li>
                <li>
                  Approved refunds are credited directly back to your original online payment method (shipping &amp; payment gateway charges are non-refundable).
                </li>
              </ol>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-base text-brandText">4. Order Cancellations &amp; Return-to-Origin (RTO)</h2>
              <p>
                Once an order is confirmed and enters kitchen batch preparation, self-serve cancellation is not available. Please verify your delivery address and items carefully before checkout.
              </p>
              <p>
                If a courier package is returned to us due to an incorrect address or delivery refusal (RTO), customers can request re-shipping or a refund minus original shipping charges and a 15% restocking deduction. In rare cases of a technical pricing error, Vishnu Home Products reserves the right to cancel the order and issue a 100% full refund.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
