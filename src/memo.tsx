import { useId } from 'react'

// Memo, the Speak It, Keep It elephant: an original lavender character drawn in SVG
// so it scales, themes and animates without image assets. Same body in every
// mood; the eyes, trunk pose and one small prop change with the mood.

export type MemoMood = 'welcoming' | 'listening' | 'thinking' | 'encouraging' | 'practising' | 'celebrating' | 'reminding'

const HAPPY: MemoMood[] = ['welcoming', 'encouraging', 'celebrating']
const TRUNK_UP: MemoMood[] = ['welcoming', 'celebrating', 'encouraging']

export function Memo({ mood = 'welcoming', size = 160, className = '', title }: { mood?: MemoMood; size?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '')
  const g = (n: string) => `${id}-${n}`
  const happy = HAPPY.includes(mood)
  const up = TRUNK_UP.includes(mood)
  const look = mood === 'thinking' ? { x: 2, y: -2.5 } : mood === 'reminding' ? { x: 2.5, y: 0 } : { x: 0, y: 0 }

  return (
    <svg
      className={`memo memo-${mood} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={g('body')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#CFC9F7" />
          <stop offset="1" stopColor="#9890E6" />
        </linearGradient>
        <linearGradient id={g('ear')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B4ACF0" />
          <stop offset="1" stopColor="#7F76DA" />
        </linearGradient>
        <radialGradient id={g('inner')} cx="0.55" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#F1EEFE" />
          <stop offset="1" stopColor="#D6D0F8" />
        </radialGradient>
        <radialGradient id={g('shine')} cx="0.38" cy="0.3" r="0.55">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="memo-figure">
        {/* body and feet */}
        <ellipse cx="100" cy="150" rx="44" ry="38" fill={`url(#${g('body')})`} />
        <ellipse cx="78" cy="184" rx="15" ry="9" fill="#8F86E0" />
        <ellipse cx="122" cy="184" rx="15" ry="9" fill="#8F86E0" />
        <path d="M70 186 h5 M76 187 h5 M118 187 h5 M124 186 h5" stroke="#E7E3FC" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="100" cy="156" rx="24" ry="20" fill="#E3DFFB" opacity="0.55" />

        {/* ears: big and rounded, set wide */}
        <g className="memo-ear memo-ear-l">
          <path d="M66 52 C34 36 10 62 16 96 C21 124 46 134 66 118 Z" fill={`url(#${g('ear')})`} />
          <path d="M62 62 C40 52 26 70 29 93 C32 113 48 119 61 109 Z" fill={`url(#${g('inner')})`} />
        </g>
        <g className="memo-ear memo-ear-r">
          <path d="M134 52 C166 36 190 62 184 96 C179 124 154 134 134 118 Z" fill={`url(#${g('ear')})`} />
          <path d="M138 62 C160 52 174 70 171 93 C168 113 152 119 139 109 Z" fill={`url(#${g('inner')})`} />
        </g>

        {/* head */}
        <circle cx="100" cy="82" r="47" fill={`url(#${g('body')})`} />
        <circle cx="100" cy="82" r="47" fill={`url(#${g('shine')})`} />
        {/* signature tuft */}
        <path d="M96 37 C92 26 102 22 104 30 C106 24 115 27 110 36" fill="none" stroke="#7F76DA" strokeWidth="3.4" strokeLinecap="round" />

        {/* eyes */}
        {happy ? (
          <g fill="none" stroke="#192B49" strokeWidth="4" strokeLinecap="round">
            <path d="M74 80 q8 -9 16 0" />
            <path d="M110 80 q8 -9 16 0" />
          </g>
        ) : (
          <g>
            <ellipse cx={82 + look.x} cy={79 + look.y} rx="6" ry="7.5" fill="#192B49" />
            <ellipse cx={118 + look.x} cy={79 + look.y} rx="6" ry="7.5" fill="#192B49" />
            <circle cx={84 + look.x} cy={76 + look.y} r="2.2" fill="#fff" />
            <circle cx={120 + look.x} cy={76 + look.y} r="2.2" fill="#fff" />
          </g>
        )}
        {mood === 'thinking' && <path d="M110 64 q9 -5 17 0" fill="none" stroke="#5C53B8" strokeWidth="3" strokeLinecap="round" />}

        {/* cheeks */}
        <ellipse cx="70" cy="95" rx="8" ry="5" fill="#F3A9C8" opacity="0.45" />
        <ellipse cx="130" cy="95" rx="8" ry="5" fill="#F3A9C8" opacity="0.45" />

        {/* smile beside the trunk */}
        <path d="M110 106 q6 5 12 -1" fill="none" stroke="#3E3699" strokeWidth="2.6" strokeLinecap="round" />

        {/* trunk: curled down at rest, raised when cheerful */}
        <g className="memo-trunk">
          {up ? (
            <>
              <path d="M98 96 C96 116 108 128 124 120 C138 113 142 98 136 88" fill="none" stroke={`url(#${g('body')})`} strokeWidth="15" strokeLinecap="round" />
              <path d="M98 96 C96 116 108 128 124 120 C138 113 142 98 136 88" fill="none" stroke="#9A92E6" strokeWidth="15" strokeLinecap="round" opacity="0.35" />
              <path d="M131 92 q6 1 9 -2" fill="none" stroke="#7068D2" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M98 96 C95 116 96 134 108 139 C117 142 124 135 121 127 C119 122 113 122 112 127" fill="none" stroke="#ACA4EC" strokeWidth="14" strokeLinecap="round" />
              <path d="M98 96 C95 116 96 134 108 139" fill="none" stroke="#9A92E6" strokeWidth="14" strokeLinecap="round" opacity="0.4" />
            </>
          )}
          <path d={up ? 'M100 108 h9 M103 116 h9' : 'M92 110 h9 M93 120 h9'} stroke="#E4E0FB" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </g>
      </g>

      {/* mood props */}
      {mood === 'listening' && (
        <g className="memo-waves" stroke="#6259C9" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M188 70 q8 22 0 44" />
          <path d="M178 78 q5 14 0 28" opacity="0.6" />
        </g>
      )}
      {mood === 'thinking' && (
        <g className="memo-dots" fill="#6259C9">
          <circle cx="150" cy="30" r="4" />
          <circle cx="164" cy="20" r="5.5" />
          <circle cx="181" cy="12" r="7" />
        </g>
      )}
      {mood === 'practising' && (
        <g className="memo-bubble">
          <rect x="132" y="104" width="58" height="42" rx="14" fill="#fff" stroke="#E0DCF9" strokeWidth="2" />
          <path d="M140 144 l-6 12 l16 -10 z" fill="#fff" />
          <g stroke="#6259C9" strokeWidth="4" strokeLinecap="round" className="memo-bars">
            <path d="M147 121 v10" />
            <path d="M155 115 v22" />
            <path d="M163 119 v14" />
            <path d="M171 113 v26" />
            <path d="M179 121 v10" />
          </g>
        </g>
      )}
      {mood === 'celebrating' && (
        <g className="memo-confetti">
          <rect x="22" y="22" width="9" height="5" rx="2" fill="#F4C76B" transform="rotate(-25 26 24)" />
          <rect x="168" y="26" width="9" height="5" rx="2" fill="#6259C9" transform="rotate(30 172 28)" />
          <circle cx="40" cy="8" r="3.5" fill="#BCE9E1" />
          <circle cx="152" cy="8" r="3.5" fill="#F4C76B" />
          <path d="M184 50 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" fill="#F4C76B" />
          <path d="M14 54 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" fill="#C9C4F3" />
        </g>
      )}
      {mood === 'encouraging' && <path className="memo-heart" d="M160 40 c-6 -10 -20 -4 -14 7 l14 13 l14 -13 c6 -11 -8 -17 -14 -7 z" fill="#F4C76B" />}
      {mood === 'welcoming' && (
        <g stroke="#F4C76B" strokeWidth="4" strokeLinecap="round" className="memo-spark">
          <path d="M152 32 l6 -12" />
          <path d="M162 42 l12 -6" />
          <path d="M146 26 l-1 -12" />
        </g>
      )}
      {mood === 'reminding' && (
        <g className="memo-clock">
          <circle cx="166" cy="34" r="20" fill="#fff" stroke="#F4C76B" strokeWidth="4" />
          <path d="M166 22 v13 l8 5" fill="none" stroke="#192B49" strokeWidth="3.4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

/** Just Memo's head, for the logo and small badges. */
export function MemoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="memo-mark">
      <path d="M22 18 C10 12 2 22 4 34 C6 44 15 47 22 41 Z" fill="#9C94E8" />
      <path d="M21 22 C13 19 8 25 9 33 C10 40 16 42 21 38 Z" fill="#E6E2FC" />
      <path d="M42 18 C54 12 62 22 60 34 C58 44 49 47 42 41 Z" fill="#9C94E8" />
      <path d="M43 22 C51 19 56 25 55 33 C54 40 48 42 43 38 Z" fill="#E6E2FC" />
      <circle cx="32" cy="29" r="16" fill="#C3BCF5" />
      <path d="M31 14 C29 10 33 8 34 11" fill="none" stroke="#7F76DA" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M25 29 q3 -3 6 0 M33 29 q3 -3 6 0" fill="none" stroke="#192B49" strokeWidth="2" strokeLinecap="round" />
      <path d="M31 35 C30 44 32 51 37 52 C41 53 43 49 41 46" fill="none" stroke="#ACA4EC" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  )
}
