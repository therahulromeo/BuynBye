import { useState, useEffect } from 'react';
import { User } from 'lucide-react';

/**
 * Displays the administrator's uploaded profile photo or a default user icon when none is set.
 */
const AdminAvatar = ({
  src,
  alt = 'Administrator',
  size = 32,
  border = '1px solid var(--color-border-default)',
  bgColor = 'var(--color-bg-subtle)',
  iconColor = 'var(--color-text-muted)',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const hasValidSrc = Boolean(src && String(src).trim() && !imgError);

  if (hasValidSrc) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setImgError(true)}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          objectFit: 'cover',
          border,
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      aria-label={alt}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        backgroundColor: bgColor,
        color: iconColor,
        border,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <User size={Math.round(size * 0.52)} />
    </div>
  );
};

export default AdminAvatar;
