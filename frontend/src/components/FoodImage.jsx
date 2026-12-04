import { useEffect, useState } from 'react';

export default function FoodImage({
  src,
  fallbackSrc,
  category,
  alt = '',
  className = '',
  loading = 'lazy',
  ...props
}) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setCurrentSrc(src);
    setFailed(false);
    setLoaded(false);
  }, [src]);

  const onError = () => {
    if (import.meta.env.DEV) console.error(`Food image failed to load: ${currentSrc || '(empty path)'}`);
    const fallback = fallbackSrc;
    if (fallback && fallback !== currentSrc) {
      setCurrentSrc(fallback);
    } else {
      setFailed(true);
    }
  };

  if (failed || !currentSrc) {
    return <span className={`food-image-placeholder ${className}`} role="img" aria-label={alt || 'Food image unavailable'}>
      <i className="fa-solid fa-bowl-food" aria-hidden="true" />
      {alt && <span>{alt}</span>}
    </span>;
  }

  return <img
    {...props}
    className={`${className}${loaded ? '' : ' food-image-loading'}`}
    src={currentSrc}
    alt={alt}
    width={props.width || 800}
    height={props.height || 600}
    loading={loading}
    decoding="async"
    onLoad={() => setLoaded(true)}
    onError={onError}
  />;
}
