import React, { useState } from "react";

const Avatar = ({ src, alt = "User", className = "student-image" }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const hasError = Boolean(src && failedSrc === src);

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
      onError={() => setFailedSrc(src)}
    />
  );
};

export default Avatar;
