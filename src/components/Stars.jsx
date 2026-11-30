import { Star } from 'lucide-react';

// Read-only stars (value 0-5) or a tap-to-rate picker when onChange is given
export default function Stars({ value = 0, size = 16, onChange }) {
  return (
    <span className={`d-stars ${onChange ? 'pick' : ''}`} aria-label={`${Number(value).toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = Math.round(value) >= n;
        const star = <Star size={size} className={on ? 'on' : ''} fill={on ? 'currentColor' : 'none'} />;
        return onChange ? (
          <button type="button" key={n} onClick={() => onChange(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`}>{star}</button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </span>
  );
}
