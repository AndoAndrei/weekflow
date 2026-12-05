// theme.js
// WeekFlow
// Author: Andrei Ando

import { createContext, useContext } from 'react';

export const light = {
  isDark:           false,
  bg:               '#F3F0E6',
  bgHeader:         'rgba(243,240,230,0.92)',
  surface:          '#FFFFFF',
  surfaceAlt:       '#ECE9DE',
  border:           '#E4E0D3',
  borderStrong:     '#D6D2C4',
  textPrimary:      '#1C1C1E',
  textSecondary:    '#6C6C70',
  textTertiary:     '#A0A0A6',
  separator:        '#EBE7DB',
  accent:           '#FFD60A',
  accentShadow:     'rgba(255,214,10,0.45)',
  check:            '#F2BE00',
  accentRing:       '#F2BE00',
  accentText:       '#A67C00',
  cardShadow:       '0 1px 6px rgba(60,50,20,0.10)',
  delete:           '#FF3B30',
  success:          '#34C759',
  toastBg:          '#1C1C1E',
  checkboxBorder:   '#B4B4BA',
  dragHandle:       '#C4C4C9',
  nudgeBg:          '#FFF3B0',
  nudgeBorder:      '#F2BE00',
  nudgeText:        '#7A6000',
};

export const dark = {
  isDark:           true,
  bg:               '#000000',
  bgHeader:         'rgba(0,0,0,0.88)',
  surface:          '#1C1C1E',
  surfaceAlt:       '#2C2C2E',
  border:           '#3A3A3C',
  borderStrong:     '#3A3A3C',
  textPrimary:      '#FFFFFF',
  textSecondary:    '#8E8E93',
  textTertiary:     '#48484A',
  separator:        '#2C2C2E',
  accent:           '#FFD60A',
  accentShadow:     'rgba(255,214,10,0.35)',
  check:            '#FFD60A',
  accentRing:       '#FFD60A',
  accentText:       '#FFD60A',
  cardShadow:       '0 1px 4px rgba(0,0,0,0.06)',
  delete:           '#FF453A',
  success:          '#30D158',
  toastBg:          '#2C2C2E',
  checkboxBorder:   '#48484A',
  dragHandle:       '#48484A',
  nudgeBg:          '#2C2400',
  nudgeBorder:      '#FFD60A',
  nudgeText:        '#FFD60A',
};

export const ThemeContext = createContext(light);
export const useTheme = () => useContext(ThemeContext);
