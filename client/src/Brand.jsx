export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64" focusable="false">
        <circle className="brand-ring" cx="32" cy="32" r="29.5" />
        <circle className="brand-face" cx="32" cy="32" r="24.5" />
        <circle className="brand-inner-ring" cx="32" cy="32" r="22" />
        <path className="brand-bail" d="m36 19 15 .2" />
        <path className="brand-stumps" d="m38 20.5.2 26m6.2-25.8.1 26m6.2-26.1-.2 25.8" />
        <circle className="brand-cricket-ball" cx="23.5" cy="39" r="9.5" />
        <path className="brand-seam" d="M18.5 32.8c.9 3.6 2.9 6.6 5.6 9 1.9 1.7 3.1 3.2 3.8 5.4m-6.1-15.9c1 3.7 3 6.7 5.7 9.1" />
      </svg>
    </span>
  );
}

export function Brand({ live = false }) {
  return (
    <span className="brand-lockup">
      <BrandMark />
      <span className="brand-name"><span>Krik</span><i>buzz</i></span>
      {live && <span className="brand-live">LIVE</span>}
    </span>
  );
}
