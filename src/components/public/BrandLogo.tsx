"use client";

import React from "react";
import type { ThemeConfig } from "@/lib/cms-types";

interface BrandLogoProps {
  theme: ThemeConfig;
  onClick?: () => void;
  compact?: boolean;
}

export function BrandLogo({ theme, onClick, compact = false }: BrandLogoProps) {
  const brand = (theme.brandName || "SWEI-On").trim();
  const hasOnSuffix = /[-:\s]?on$/i.test(brand);
  const prefix = hasOnSuffix ? brand.replace(/[-:\s]?on$/i, "") : brand;

  return (
    <button
      type="button"
      className="brand-lockup"
      onClick={onClick}
      aria-label={`${brand} 홈으로 이동`}
      title={`${brand} · ${theme.brandSub || theme.slogan}`}
    >
      {theme.logoUrl ? (
        <img
          src={theme.logoUrl}
          alt={theme.logoAlt || `${brand} 로고`}
          className="brand-mascot"
          loading="eager"
          decoding="async"
        />
      ) : null}

      <span className="brand-wordmark">
        <span className="brand-main-text">{prefix}</span>
        {hasOnSuffix ? (
          <>
            <span className="brand-colon" aria-hidden="true">
              <i />
              <i />
            </span>
            <span className="brand-on-pill">
              <span>ON</span>
              <span className="brand-on-dot" aria-hidden="true" />
            </span>
          </>
        ) : null}
      </span>

      {!compact && theme.brandSub ? (
        <span className="brand-sub-label">{theme.brandSub}</span>
      ) : null}
    </button>
  );
}
