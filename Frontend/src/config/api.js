const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://spm-1-u37a.onrender.com"
).replace(/\/+$/, "");

export default API_BASE_URL;
