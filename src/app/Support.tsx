/** Brent's own PayPal. Somebody helping out leaves the site for this: no money's ever handled here, and it never buys anything here. */
export const PAYPAL = { name: "BrentMcDonald965", url: "https://www.paypal.com/paypalme/BrentMcDonald965" };
export function Support() {
  return (
    <section className="support">
      <h3>Support Brent and <span translate="no">The Hollow Studio</span></h3>
      <p>Moon Squad's free, and it stays free. If you'd like to help keep the lights on, you can chip in with PayPal. Any amount, or nothing at all.</p>
      <div>
        <img className="qr" src="/support/paypal-qr.png" alt="A code to scan with a phone camera. It opens Brent's PayPal." width="150" height="150" loading="lazy" />
        <span><a className="b pri" href={PAYPAL.url} target="_blank" rel="noopener noreferrer"><img src="/support/paypal.webp" alt="" /><b>Open PayPal</b></a><small translate="no">@{PAYPAL.name}</small><small>Scan the code, or tap the button if you're on your phone.</small></span>
      </div>
      <p className="fine">It's a gift to Brent, not a purchase. It doesn't get you Moon Dust, points or better odds.</p>
    </section>
  );
}
