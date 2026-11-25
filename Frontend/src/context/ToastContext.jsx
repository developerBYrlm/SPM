import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import "./ToastContext.css";

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "success", duration = 3200) => {
      if (!message) return;
      const id = ++idRef.current;

      setToasts((prev) => {
        const next = [...prev, { id, message: String(message), type }];
        // Keep at most 4 stacked notifications visible at a time
        return next.slice(-4);
      });

      const timer = setTimeout(() => {
        dismissToast(id);
      }, duration);
      timersRef.current.set(id, timer);

      return id;
    },
    [dismissToast]
  );

  const toastApi = useMemo(
    () => ({
      show: showToast,
      success: (msg, duration) => showToast(msg, "success", duration),
      error: (msg, duration = 4000) => showToast(msg, "error", duration),
      warning: (msg, duration = 5000) => showToast(msg, "warning", duration),
      info: (msg, duration) => showToast(msg, "info", duration),
      dismiss: dismissToast,
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={toastApi}>
      {children}
      <div className="global-toast-container" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => {
          const iconClass =
            t.type === "error"
              ? "fa-circle-exclamation"
              : t.type === "warning"
              ? "fa-triangle-exclamation"
              : t.type === "info"
              ? "fa-circle-info"
              : "fa-circle-check";

          return (
            <div key={t.id} className={`global-toast ${t.type}`} role="status">
              <i className={`fa-solid ${iconClass} global-toast-icon`} />
              <span className="global-toast-message">{t.message}</span>
              <button
                type="button"
                className="global-toast-close"
                onClick={() => dismissToast(t.id)}
                aria-label="Close notification"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Graceful fallback if rendered outside provider
    return {
      show: () => {},
      success: () => {},
      error: () => {},
      warning: () => {},
      info: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
};
