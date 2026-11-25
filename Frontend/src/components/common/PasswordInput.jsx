import React, { useState } from "react";

const PasswordInput = ({
  name = "password",
  value,
  onChange,
  placeholder = "Include letters, symbol & numbers",
  minLength = 6,
  required = false,
}) => {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="password-wrapper">
      <input
        type={showPassword ? "text" : "password"}
        name={name}
        value={value}
        minLength={minLength}
        placeholder={placeholder}
        required={required}
        onChange={onChange}
      />
      <i
        className={`fa-solid ${showPassword ? "fa-eye-slash" : "fa-eye"}`}
        onClick={() => setShowPassword((prev) => !prev)}
        title={showPassword ? "Hide password" : "Show password"}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setShowPassword((prev) => !prev);
          }
        }}
      />
    </div>
  );
};

export default PasswordInput;
