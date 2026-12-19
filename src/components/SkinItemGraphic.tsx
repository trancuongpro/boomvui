import React from 'react';
import { SkinItem } from '../types/game';

interface SkinItemGraphicProps {
  item: SkinItem;
  overrideColor?: string;
}

export const SkinItemGraphic: React.FC<SkinItemGraphicProps> = ({
  item,
  overrideColor,
}) => {
  const { category, silhouette, ornament, primaryColor, secondaryColor: s, accentColor: a } = item;
  const p = overrideColor || primaryColor;
  const sil = silhouette % 10;
  const upper = silhouette >= 10;

  return (
    <svg
      viewBox="0 0 80 64"
      className="w-full h-full drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)]"
      aria-label={item.name}
    >
      {category === 'hat' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          {sil === 0 && (
            <>
              <path d="M18 38 C18 20, 56 20, 56 38 Z" fill={p} />
              <path
                d={upper ? 'M34 35 L10 40 C14 44, 32 43, 40 39 Z' : 'M46 35 L70 40 C66 44, 48 43, 40 39 Z'}
                fill={s}
              />
              <circle cx="38" cy="27" r="4" fill={a} />
            </>
          )}
          {sil === 1 && (
            <>
              <polygon
                points={upper ? '14,46 14,18 25,30 33,12 40,28 47,12 55,30 66,18 66,46' : '16,46 16,24 27,34 40,14 53,34 64,24 64,46'}
                fill={p}
              />
              <rect x="15" y="42" width="50" height="7" rx="2" fill={s} />
              <circle cx="40" cy="34" r="4" fill={a} />
            </>
          )}
          {sil === 2 && (
            <>
              {upper ? (
                <>
                  <circle cx="23" cy="20" r="8" fill={p} />
                  <circle cx="57" cy="20" r="8" fill={p} />
                </>
              ) : (
                <>
                  <polygon points="20,28 24,10 34,22" fill={p} />
                  <polygon points="60,28 56,10 46,22" fill={p} />
                </>
              )}
              <path d="M18 42 C18 22, 62 22, 62 42 Z" fill={p} />
              <rect x="16" y="40" width="48" height="9" rx="4" fill={s} />
              <circle cx="24" cy="18" r="2.8" fill={a} />
              <circle cx="56" cy="18" r="2.8" fill={a} />
            </>
          )}
          {sil === 3 && (
            <>
              <path d="M12 40 Q40 28 68 40 L60 47 Q40 42 20 47 Z" fill={p} />
              <path d="M22 36 C24 18, 56 18, 58 36 Z" fill={s} />
              <polygon points="40,21 45,29 40,37 35,29" fill={a} />
            </>
          )}
          {sil === 4 && (
            <>
              <polygon points={upper ? '46,8 22,42 58,42' : '38,7 22,42 58,42'} fill={p} />
              <ellipse cx="40" cy="43" rx="28" ry="6.5" fill={s} />
              <rect x="27" y="34" width="26" height="6" fill={a} />
            </>
          )}
          {sil === 5 && (
            <>
              <ellipse cx="29" cy="24" rx="7" ry={upper ? 12 : 17} transform="rotate(-18 29 24)" fill={s} />
              <ellipse cx="51" cy="24" rx="7" ry={upper ? 12 : 17} transform="rotate(18 51 24)" fill={s} />
              <path d="M20 46 C20 34, 60 34, 60 46" fill="none" stroke={p} strokeWidth="6" strokeLinecap="round" />
              <circle cx="40" cy="36" r="4" fill={a} />
            </>
          )}
          {sil === 6 && (
            <>
              <circle cx="40" cy="34" r="21" fill={p} />
              {upper && <polygon points="40,7 36,17 44,17" fill={s} />}
              <rect x="24" y="26" width="34" height="14" rx="6" fill={a} />
            </>
          )}
          {sil === 7 && (
            <>
              <ellipse cx="42" cy="34" rx="25" ry="13" transform="rotate(-10 42 34)" fill={p} />
              <rect x="22" y="42" width="36" height="6" rx="3" fill={s} />
              <circle cx="43" cy="17" r="4" fill={a} />
            </>
          )}
          {sil === 8 && (
            <>
              <ellipse cx="40" cy="43" rx="30" ry="7" fill={p} />
              <path d="M23 41 L26 20 Q40 16 54 20 L57 41 Z" fill={p} />
              <rect x="24" y="34" width="32" height="5" fill={a} />
            </>
          )}
          {sil === 9 && (
            <>
              <ellipse cx="40" cy="18" rx="18" ry="5" fill="none" stroke={a} strokeWidth="4.5" />
              <rect x="19" y="34" width="42" height="12" rx="4" fill={p} />
              <rect x="33" y="36" width="14" height="8" rx="2" fill={s} />
            </>
          )}
          {/* Ornament feather / gem */}
          {(ornament === 2 || ornament === 4) && (
            <path d="M56 32 Q68 18 62 8 Q54 16 54 28 Z" fill={a} />
          )}
        </g>
      )}

      {category === 'glasses' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          {(sil === 0 || sil === 1 || sil === 4) && (
            <>
              <circle cx="25" cy="33" r={upper ? 11 : 13} fill={a} fillOpacity="0.82" stroke={p} strokeWidth="3.5" />
              <circle cx="55" cy="33" r={upper ? 11 : 13} fill={a} fillOpacity="0.82" stroke={p} strokeWidth="3.5" />
              <line x1="37" y1="32" x2="43" y2="32" stroke={p} strokeWidth="3.5" />
              <line x1="20" y1="27" x2="27" y2="34" stroke="#fff" strokeWidth="2" />
            </>
          )}
          {(sil === 2 || sil === 5) && (
            <>
              <path d="M12 24 Q25 18 36 28 Q35 44 23 44 Q11 42 12 24 Z" fill={a} fillOpacity="0.85" stroke={p} strokeWidth="3" />
              <path d="M68 24 Q55 18 44 28 Q45 44 57 44 Q69 42 68 24 Z" fill={a} fillOpacity="0.85" stroke={p} strokeWidth="3" />
              <line x1="36" y1="29" x2="44" y2="29" stroke={p} strokeWidth="3" />
            </>
          )}
          {(sil === 3 || sil === 7 || sil === 9) && (
            <>
              <rect x="11" y="21" width="58" height="22" rx={upper ? 10 : 5} fill={a} fillOpacity="0.88" stroke={p} strokeWidth="3.5" />
              <line x1="18" y1="28" x2="62" y2="28" stroke="#fff" strokeWidth="2.5" strokeOpacity="0.65" />
            </>
          )}
          {sil === 6 && (
            <>
              <circle cx="44" cy="30" r="14" fill={a} fillOpacity="0.82" stroke={p} strokeWidth="3.5" />
              <path d="M58 34 Q63 48 54 56" fill="none" stroke={s} strokeWidth="2.5" />
            </>
          )}
          {sil === 8 && (
            <>
              <rect x="12" y="22" width="24" height="19" rx="4" fill={a} fillOpacity="0.85" stroke={p} strokeWidth="3.5" />
              <rect x="44" y="22" width="24" height="19" rx="4" fill={a} fillOpacity="0.85" stroke={p} strokeWidth="3.5" />
              <line x1="36" y1="28" x2="44" y2="28" stroke={p} strokeWidth="3.5" />
            </>
          )}
        </g>
      )}

      {category === 'hair' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          {sil === 0 && (
            <path d="M18 46 L14 26 L26 30 L28 10 L40 22 L52 8 L54 28 L66 24 L60 46 Q40 36 18 46 Z" fill={p} />
          )}
          {sil === 1 && (
            <>
              <path d="M22 36 C22 14, 58 14, 58 36 Z" fill={p} />
              <path d="M22 28 L10 52 L22 50 Z" fill={p} />
              <path d="M58 28 L70 52 L58 50 Z" fill={p} />
              <circle cx="21" cy="28" r="4" fill={a} />
              <circle cx="59" cy="28" r="4" fill={a} />
            </>
          )}
          {sil === 2 && (
            <path d="M20 54 C16 20, 26 10, 40 10 C54 10, 64 20, 60 54 L50 50 L40 32 L30 50 Z" fill={p} />
          )}
          {sil === 3 && (
            <>
              <path d="M22 40 C22 16, 58 16, 58 40 Z" fill={p} />
              <path d="M48 18 C64 12, 72 34, 62 52 L52 44 Z" fill={p} />
              <circle cx="48" cy="19" r="4" fill={a} />
            </>
          )}
          {sil === 4 && (
            <path d="M18 44 C18 14, 62 14, 62 44 L52 42 L40 32 L28 42 Z" fill={p} />
          )}
          {sil === 5 && (
            <path d="M18 44 C18 16, 62 16, 62 44 Q46 28 24 38 Z" fill={p} />
          )}
          {sil === 6 && (
            <>
              <circle cx="30" cy="26" r="14" fill={p} />
              <circle cx="50" cy="26" r="14" fill={p} />
              <circle cx="40" cy="20" r="14" fill={p} />
            </>
          )}
          {sil === 7 && (
            <>
              <circle cx="22" cy="18" r="9" fill={p} />
              <circle cx="58" cy="18" r="9" fill={p} />
              <path d="M22 42 C22 20, 58 20, 58 42 Z" fill={p} />
              <circle cx="22" cy="22" r="3" fill={a} />
              <circle cx="58" cy="22" r="3" fill={a} />
            </>
          )}
          {sil === 8 && (
            <path d="M22 44 L22 22 Q44 6 60 22 L56 44 Q40 30 22 44 Z" fill={p} />
          )}
          {sil === 9 && (
            <>
              <path d="M22 36 C22 14, 58 14, 58 36 Z" fill={p} />
              <circle cx="22" cy="40" r="5" fill={p} />
              <circle cx="21" cy="48" r="4.5" fill={p} />
              <circle cx="58" cy="40" r="5" fill={p} />
              <circle cx="59" cy="48" r="4.5" fill={p} />
            </>
          )}
          {(upper || ornament >= 2) && (
            <path d="M40 14 Q48 4 54 11" fill="none" stroke={a} strokeWidth="3.5" strokeLinecap="round" />
          )}
        </g>
      )}

      {category === 'top' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          <path
            d={
              upper
                ? 'M26 11 L8 25 L16 39 L24 32 L24 56 L56 56 L56 32 L64 39 L72 25 L54 11 Q40 19 26 11 Z'
                : 'M26 12 L10 26 L18 36 L25 30 L25 56 L55 56 L55 30 L62 36 L70 26 L54 12 Q40 19 26 12 Z'
            }
            fill={p}
          />
          {(sil === 0 || sil === 6) && (
            <>
              <ellipse cx="40" cy="14" rx="13" ry="6" fill={a} />
              <rect x="30" y="39" width="20" height="12" rx="3" fill={s} />
            </>
          )}
          {(sil === 1 || sil === 3 || sil === 7) && (
            <>
              <polygon points="32,14 40,29 48,14" fill="#ffffff" />
              <polygon points="33,19 47,25 47,19 33,25" fill={a} />
            </>
          )}
          {(sil === 2 || sil === 5) && (
            <>
              <line x1="25" y1="22" x2="55" y2="22" stroke={a} strokeWidth="4" />
              <rect x="37" y="16" width="6" height="40" fill={s} />
            </>
          )}
          {(sil === 4 || sil === 8 || sil === 9) && (
            <>
              <line x1="28" y1="15" x2="52" y2="54" stroke={a} strokeWidth="5" />
              <rect x="25" y="42" width="30" height="6" fill={s} />
            </>
          )}
        </g>
      )}

      {category === 'pants' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          {sil === 0 || sil === 4 ? (
            <>
              <polygon points={upper ? '24,12 56,12 68,54 12,54' : '24,14 56,14 66,52 14,52'} fill={p} />
              <line x1="16" y1="47" x2="64" y2="47" stroke={a} strokeWidth="4" />
              <line x1="33" y1="14" x2="28" y2="52" stroke={s} strokeWidth="2" />
              <line x1="47" y1="14" x2="52" y2="52" stroke={s} strokeWidth="2" />
            </>
          ) : sil === 1 || sil === 5 ? (
            <>
              <polygon points="22,14 58,14 62,42 44,42 40,28 36,42 18,42" fill={p} />
              <rect x="22" y="14" width="36" height="6" fill={a} />
            </>
          ) : (
            <>
              <polygon points="23,10 57,10 61,56 44,56 40,29 36,56 19,56" fill={p} />
              <rect x="23" y="10" width="34" height="6" fill={s} />
              {(sil === 2 || sil === 7 || upper) && (
                <>
                  <rect x="21" y="28" width="7" height="12" rx="2" fill={a} />
                  <rect x="52" y="28" width="7" height="12" rx="2" fill={a} />
                </>
              )}
            </>
          )}
        </g>
      )}

      {category === 'shoes' && (
        <g stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">
          {sil === 2 || sil === 5 || sil === 7 ? (
            <>
              <path d="M22 12 L42 12 L42 36 L62 42 C66 44, 66 52, 58 52 L20 52 Z" fill={p} />
              <rect x="19" y="47" width="44" height="6" rx="2" fill={s} />
              <rect x="22" y="22" width="20" height="5" fill={a} />
            </>
          ) : (
            <>
              <path d="M18 24 L36 24 L42 34 L64 40 C68 42, 67 51, 59 51 L17 51 Z" fill={p} />
              <rect x="16" y="46" width="49" height="6" rx="2.5" fill={s} />
              <circle cx="57" cy="43" r="5" fill={a} />
              {(sil === 1 || upper) && <polygon points="18,32 7,20 22,25" fill={a} />}
              {sil === 3 && (
                <>
                  <circle cx="26" cy="54" r="4" fill={a} />
                  <circle cx="52" cy="54" r="4" fill={a} />
                </>
              )}
            </>
          )}
        </g>
      )}
    </svg>
  );
};
