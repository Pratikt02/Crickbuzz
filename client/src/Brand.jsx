export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" focusable="false">
        <path className="brand-disc" d="M20 1.7c4.1.1 8.6 1.8 11.8 4.7 3.4 3 5.5 7.5 5.4 12.1.1 4.7-1.8 9.2-5 12.7-3.2 3.4-7.7 5.6-12.4 5.5-4.6 0-9.2-1.9-12.5-5.2C4 28.2 2.1 23.7 2.3 19.1c.1-4.6 2-9 5.2-12.2 3.3-3.4 7.8-5.3 12.5-5.2Z" />
        <path className="brand-bail" d="m21 11.7 11.4.2" />
        <path className="brand-stumps" d="m21.6 13.1.2 16.7m5-16.5.1 16.8m5-16.9-.3 16.5" />
        <path className="brand-cricket-ball" d="M12.8 18.7c2.8.1 5.1 2.5 5 5.3-.1 2.8-2.5 5.1-5.3 5-2.9-.1-5.1-2.5-5-5.4.1-2.8 2.5-5 5.3-4.9Z" />
        <path className="brand-seam" d="M9.5 20c.8 1.7 1.8 3.1 3.4 4.4 1.1.9 2.1 1.8 2.7 3m-3.5-8.2c.8 1.8 1.8 3.2 3.5 4.5" />
      </svg>
    </span>
  );
}

export function Brand({ live = false }) {
  return (
    <span className="brand-lockup">
      <BrandMark />
      <span className="brand-name"><span>krik</span><i>buzz</i></span>
      {live && <span className="brand-live">LIVE</span>}
    </span>
  );
}
