import React from "react";

interface GeminiSparkProps {
  className?: string;
  size?: number;
}

export const GeminiSpark: React.FC<GeminiSparkProps> = ({
  className = "",
  size = 20,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="meridianSparkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1A73E8" />
          <stop offset="55%" stopColor="#4B7BEC" />
          <stop offset="100%" stopColor="#7B61FF" />
        </linearGradient>
      </defs>
      <path
        d="M12 2C12.4 7.1 16.9 11.6 22 12C16.9 12.4 12.4 16.9 12 22C11.6 16.9 7.1 12.4 2 12C7.1 11.6 11.6 7.1 12 2Z"
        fill="url(#meridianSparkGrad)"
      />
    </svg>
  );
};
