import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { isSafeUrl } from '../utils/urlValidation';

export interface BrandingFeatures {
  bulletins_enabled: boolean;
  activity_feed_enabled: boolean;
  media_library_enabled: boolean;
  invite_only_registration: boolean;
}

interface BrandingContextType {
  appName: string;
  logoUrl: string;
  features: BrandingFeatures;
  refreshBranding: () => Promise<void>;
}

const DEFAULT_FEATURES: BrandingFeatures = {
  bulletins_enabled: true,
  activity_feed_enabled: true,
  media_library_enabled: true,
  invite_only_registration: false
};

const BrandingContext = createContext<BrandingContextType>({
  appName: 'WebNook',
  logoUrl: '/branding/logo.png',
  features: DEFAULT_FEATURES,
  refreshBranding: async () => {}
});

export const useBranding = () => useContext(BrandingContext);

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [appName, setAppName] = useState('WebNook');
  const [logoUrl, setLogoUrl] = useState('/branding/logo.png');
  const [features, setFeatures] = useState<BrandingFeatures>(DEFAULT_FEATURES);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/branding/public');
      if (!res.ok) return;
      const data = await res.json();
      if (data.app_name) {
        setAppName(data.app_name);
      }
      if (data.logo_url && isSafeUrl(data.logo_url, true, false)) {
        setLogoUrl(data.logo_url);
        const faviconEl = document.getElementById('favicon') as HTMLLinkElement | null;
        if (faviconEl) {
          faviconEl.href = data.logo_url;
        }
      }
      if (data.features) {
        setFeatures({
          bulletins_enabled: data.features.bulletins_enabled !== false,
          activity_feed_enabled: data.features.activity_feed_enabled !== false,
          media_library_enabled: data.features.media_library_enabled !== false,
          invite_only_registration: Boolean(data.features.invite_only_registration)
        });
      }
    } catch {}
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ appName, logoUrl, features, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
};
