import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingDisplayProps {
  rating?: number | string;
  size?: number;
}

export const StarRatingDisplay: React.FC<StarRatingDisplayProps> = ({
  rating = 5,
  size = 14
}) => {
  const parsedStr = typeof rating === 'number' ? rating : parseFloat(String(rating).replace(/[^\d.]/g, ''));
  const numRating = Number.isFinite(parsedStr) ? parsedStr : 5;
  const clamped = Math.max(0, Math.min(5, numRating));

  const stars = [];
  for (let i = 1; i <= 5; i++) {
    const diff = clamped - (i - 1);
    if (diff >= 0.75) {
      // Full Star
      stars.push(<Star key={i} size={size} fill="#facc15" color="#facc15" />);
    } else if (diff >= 0.25) {
      // Half Star / Partial Star
      stars.push(
        <div key={i} style={{ position: 'relative', width: `${size}px`, height: `${size}px`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 0 }}>
          <Star size={size} color="rgba(255,255,255,0.3)" style={{ position: 'absolute', top: 0, left: 0, display: 'block' }} />
          <div style={{ width: '50%', height: `${size}px`, overflow: 'hidden', position: 'absolute', top: 0, left: 0, display: 'block' }}>
            <Star size={size} fill="#facc15" color="#facc15" style={{ display: 'block' }} />
          </div>
        </div>
      );
    } else {
      // Empty Star
      stars.push(<Star key={i} size={size} color="rgba(255,255,255,0.3)" />);
    }
  }

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }} title={`${clamped.toFixed(1)} / 5 stars`}>
      {stars}
      <span style={{ fontSize: '0.72rem', fontWeight: 700, marginLeft: '4px', color: '#facc15' }}>
        {clamped.toFixed(1)}
      </span>
    </div>
  );
};
