/**
 * Habitime Modern Wellness Tasarım Token'ları
 * Tüm ekran ve bileşenlerde ortak renk, tipografi, boşluk ve yuvarlama standartları.
 */

export const THEME = {
  colors: {
    // Temel Tuval & Yüzeyler
    canvas: '#F4F7FB',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    border: '#E2E8F0',
    borderStrong: '#CBD5E1',

    // Metin Hiyerarşisi
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',

    // Ana Marka Vurgusu (Modern Gökyüzü / Turkuaz)
    primary: '#0284C7',
    primaryLight: '#E0F2FE',
    primaryBorder: '#BAE6FD',

    // Yaşayan Maskot / Gelişim (Yumuşak Zümrüt / Nane)
    living: {
      card: '#ECFDF5',
      border: '#A7F3D0',
      container: '#D1FAE5',
      track: '#D1FAE5',
      fill: '#10B981',
      text: '#065F46',
      accent: '#059669',
    },

    // Su / Hidrasyon (Ferah Gökyüzü Mavisi)
    water: {
      card: '#F0F9FF',
      border: '#BAE6FD',
      circle: '#E0F2FE',
      track: '#E0F2FE',
      fill: '#0EA5E9',
      text: '#0369A1',
      badgeBg: '#E0F2FE',
      badgeText: '#0369A1',
      percent: '#0284C7',
      actionBg: '#0284C7',
    },

    // İlaç / Sağlık (Yumuşak Mercan Gül)
    medication: {
      card: '#FFF1F2',
      border: '#FECDD3',
      circle: '#FFE4E6',
      track: '#FFE4E6',
      fill: '#F43F5E',
      text: '#9F1239',
      badgeBg: '#FFE4E6',
      badgeText: '#9F1239',
      percent: '#E11D48',
      actionBg: '#E11D48',
    },

    // Durum & Ödül Renkleri
    status: {
      successBg: '#DCFCE7',
      successText: '#15803D',
      successBorder: '#86EFAC',
      warningBg: '#FEF3C7',
      warningText: '#B45309',
      warningBorder: '#FDE68A',
      dangerBg: '#FEE2E2',
      dangerText: '#B91C1C',
      dangerBorder: '#FCA5A5',
      bonusBg: '#FFEDD5',
      bonusText: '#C2410C',
    },
  },

  typography: {
    displayTitle: {
      fontSize: 24,
      fontWeight: '800',
      color: '#0F172A',
      letterSpacing: -0.3,
    },
    cardHeadline: {
      fontSize: 17,
      fontWeight: '800',
      color: '#0F172A',
    },
    metricLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: '#334155',
    },
    actionButton: {
      fontSize: 14,
      fontWeight: '700',
    },
    badgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    percentText: {
      fontSize: 13,
      fontWeight: '800',
    },
    helperText: {
      fontSize: 12,
      fontWeight: '500',
      color: '#64748B',
      lineHeight: 17,
    },
  },

  radii: {
    card: 20,
    container: 16,
    input: 12,
    pill: 9999,
  },

  spacing: {
    gutter: 16,
    cardGap: 14,
    cardPadding: 16,
    badgeGap: 6,
    rowGap: 10,
  },

  shadows: {
    card: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    floating: {
      shadowColor: '#0284C7',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 5,
    },
  },
};

export default THEME;
