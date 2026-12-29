/** Ritade ikoner, samma i alla familjens appar. */
import type { ReactNode } from 'react';

const S = ({ children, size = 24, w = 2.2, fill }: { children: ReactNode; size?: number; w?: number; fill?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
    {children}
  </svg>
);
type P = { size?: number };
export const Check = ({ size = 22 }: P) => <S size={size} w={3}><path d="M5 12l5 5L20 7" /></S>;
export const Camera = ({ size = 26 }: P) => <S size={size}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></S>;
export const Picture = ({ size = 26 }: P) => <S size={size}><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 16l5-5 4 4 2-2 5 5" /></S>;
export const Close = ({ size = 22 }: P) => <S size={size} w={2.5}><path d="M6 6l12 12M18 6L6 18" /></S>;
export const Eld = ({ size = 18 }: P) => <S size={size} fill><path d="M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-7 1-10z" /></S>;
export const Hjarta = ({ size = 18 }: P) => <S size={size} fill><path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" /></S>;
export const Tumme = ({ size = 18 }: P) => <S size={size} w={2.5}><path d="M4 10h3v10H4zM7 10l4-7c1.5 0 2.5 1 2 3l-1 4h6a2 2 0 012 2.4l-1.4 6A2 2 0 0116.6 20H7" /></S>;
export const Applad = ({ size = 18 }: P) => <S size={size}><path d="M8 13l-3.2-3.4a1.4 1.4 0 012-2L11 12M9 9.800L7.500 7.500a1.400 1.400 0 012.200-1.700L14 10.500M12.300 8.500l-.6-1a1.400 1.400 0 012.300-1.500l3.400 4.600c2 2.800 1.700 5.900-.3 7.900s-5.400 2.300-7.600.2L6 15.300M17 3.500V2M20 5l1-1M21.500 8H23" /></S>;
