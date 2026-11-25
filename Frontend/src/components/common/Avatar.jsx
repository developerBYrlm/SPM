import React, { useEffect, useState } from "react";

const Avatar = ({ src, alt = "User", className = "student-image" }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className={`${className} avatar-fallback`} title={alt} aria-label={alt}>
        <i className="fa-solid fa-user"></i>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setHasError(true)}
    />
  );
};

export default Avatar;
