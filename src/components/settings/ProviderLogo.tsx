import React from "react";

interface ProviderLogoProps {
  providerId: string;
  size?: number;
}

export const ProviderLogo: React.FC<ProviderLogoProps> = ({ providerId, size = 18 }) => {
  switch (providerId) {
    case "ollama":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="#00e5ff" strokeWidth="1.8" />
          <path d="M9 10.5c0-.9.6-2 1.2-2.4.5.4.9 1.2 1 1.9h1.6c.1-.7.5-1.5 1-1.9.6.4 1.2 1.5 1.2 2.4v2.3c0 1.8-1.3 3.2-3 3.2s-3-1.4-3-3.2v-2.3z" stroke="#e2e8f0" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="10.7" cy="12.2" r="0.7" fill="#00e5ff" />
          <circle cx="13.3" cy="12.2" r="0.7" fill="#00e5ff" />
        </svg>
      );

    case "gemini":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="geminiGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="55%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
          </defs>
          <path
            d="M12 2.5C12.7 7.6 16.4 11.3 21.5 12C16.4 12.7 12.7 16.4 12 21.5C11.3 16.4 7.6 12.7 2.5 12C7.6 11.3 11.3 7.6 12 2.5Z"
            fill="url(#geminiGrad)"
          />
        </svg>
      );

    case "anthropic":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M14.3 4.5h2.9L21.5 19.5h-2.8l-1-3.4h-4.6l-1 3.4H9.3L14.3 4.5zm-.4 9.1h3.1l-1.5-5.4-1.6 5.4z" fill="#e07a5f" />
          <path d="M6.4 4.5h2.7L4.7 19.5H2L6.4 4.5z" fill="#f3a68e" />
        </svg>
      );

    case "nebius":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="12,2.5 20.5,7.25 20.5,16.75 12,21.5 3.5,16.75 3.5,7.25" stroke="#818cf8" strokeWidth="1.8" fill="rgba(129,140,248,0.12)" />
          <path d="M8.5 15.5V8.5l7 7V8.5" stroke="#c7d2fe" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "groq":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M13.5 2.5L5.5 13h6l-1 8.5L18.5 11h-6l1-8.5z" fill="#f59e0b" stroke="#fbbf24" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );

    case "custom":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" stroke="#34d399" strokeWidth="1.7" />
          <ellipse cx="12" cy="12" rx="3.8" ry="8.5" stroke="#34d399" strokeWidth="1.4" />
          <line x1="3.8" y1="12" x2="20.2" y2="12" stroke="#34d399" strokeWidth="1.4" />
        </svg>
      );
  }
};
