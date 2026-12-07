// Memo, the Speak It, Keep It mascot: an original lavender elephant drawn in SVG.
// One body, seven moods; accessories and expressions change, the character doesn't.
import { useId } from 'react'

export type MemoMood = 'welcoming' | 'listening' | 'thinking' | 'encouraging' | 'practising' | 'celebrating' | 'reminding'

const TRUNK: Record<MemoMood, string> = {
  // From under the eyes, the trunk curls up into a wave or hangs in a relaxed curve.
  welcoming: 'M104 100 C 108 118, 124 124, 136 112 C 146 102, 148 88, 140 80',
  listening: 'M104 100 C 104 120, 112 134, 126 134 C 134 134, 138 128, 136 122',
  thinking: 'M104 100 C 102 116, 96 126, 86 126 C 78 126, 76 118, 82 114',
  encouraging: 'M104 100 C 108 118, 124 124, 136 112 C 146 102, 148 88, 140 80',
  practising: 'M104 100 C 108 118, 122 126, 134 118 C 142 112, 146 104, 144 96',
  celebrating: 'M104 100 C 110 116, 124 116, 132 102 C 138 90, 140 76, 134 66',
  reminding: 'M104 100 C 110 116, 124 116, 132 102 C 138 90, 140 76, 134 66',
}

export default function Memo({ mood = 'welcoming', size = 160, className = '', title }: { mood?: MemoMood; size?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, '')
  const skin = `memo-skin-${id}`
  const ear = `memo-ear-${id}`
  const happyEyes = mood === 'celebrating' || mood === 'encouraging'
  const lookUp = mood === 'thinking'
  const label = title ?? `Memo the elephant, ${mood}`

  return (
    <svg
      className={`memo memo-${mood} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={skin} x1="60" y1="40" x2="150" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#D9D5F8" />
          <stop offset="0.55" stopColor="#B4ADEF" />
          <stop offset="1" stopColor="#8F86E0" />
        </linearGradient>
        <linearGradient id={ear} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E9C9EE" />
          <stop offset="1" stopColor="#C9B5F0" />
        </linearGradient>
      </defs>

      {/* soft ground shadow */}
      <ellipse cx="104" cy="190" rx="54" ry="6" fill="#6259C9" opacity="0.12" />

      <g className="memo-body">
        {/* ears: large and rounded, behind the head */}
        <g className="memo-ear memo-ear-l">
          <path d="M70 58 C 34 44, 16 80, 26 110 C 34 132, 60 136, 74 118 Z" fill={`url(#${skin})`} />
          <path d="M66 68 C 42 60, 30 84, 36 104 C 42 120, 58 122, 68 110 Z" fill={`url(#${ear})`} opacity="0.85" />
        </g>
        <g className="memo-ear memo-ear-r">
          <path d="M134 56 C 170 40, 190 76, 182 106 C 176 130, 150 136, 134 118 Z" fill={`url(#${skin})`} />
          <path d="M138 66 C 162 56, 176 80, 172 100 C 168 116, 152 120, 140 108 Z" fill={`url(#${ear})`} opacity="0.85" />
        </g>

        {/* body and feet */}
        <ellipse cx="104" cy="150" rx="46" ry="38" fill={`url(#${skin})`} />
        <ellipse cx="104" cy="158" rx="26" ry="20" fill="#E6E3FA" opacity="0.55" />
        <ellipse cx="80" cy="182" rx="15" ry="9" fill="#A69EEA" />
        <ellipse cx="128" cy="182" rx="15" ry="9" fill="#A69EEA" />
        <g fill="#EAE7FA">
          <circle cx="74" cy="183" r="2.2" />
          <circle cx="80" cy="184.5" r="2.2" />
          <circle cx="86" cy="183" r="2.2" />
          <circle cx="122" cy="183" r="2.2" />
          <circle cx="128" cy="184.5" r="2.2" />
          <circle cx="134" cy="183" r="2.2" />
        </g>
        {/* tail */}
        <path d="M148 162 C 160 166, 162 176, 156 180" stroke="#9C94E6" strokeWidth="4" fill="none" strokeLinecap="round" />

        {/* head */}
        <circle cx="102" cy="82" r="44" fill={`url(#${skin})`} />
        <ellipse cx="90" cy="62" rx="22" ry="12" fill="#fff" opacity="0.22" />
        {/* signature tuft */}
        <path d="M100 39 C 96 30, 104 26, 108 32 C 110 26, 118 28, 114 36" stroke="#8F86E0" strokeWidth="3" fill="none" strokeLinecap="round" />

        {/* cheeks */}
        <ellipse cx="78" cy="98" rx="8" ry="5" fill="#F2A7C8" opacity="0.45" />
        <ellipse cx="128" cy="98" rx="8" ry="5" fill="#F2A7C8" opacity="0.45" />

        {/* eyes */}
        {happyEyes ? (
          <g stroke="#192B49" strokeWidth="3.2" fill="none" strokeLinecap="round">
            <path d="M84 84 q 6 -7 12 0" />
            <path d="M110 84 q 6 -7 12 0" />
          </g>
        ) : (
          <g className="memo-eyes">
            <ellipse cx="90" cy={lookUp ? 80 : 84} rx="4.6" ry="6.2" fill="#192B49" />
            <ellipse cx="116" cy={lookUp ? 80 : 84} rx="4.6" ry="6.2" fill="#192B49" />
            <circle cx="91.6" cy={lookUp ? 77.4 : 81.4} r="1.7" fill="#fff" />
            <circle cx="117.6" cy={lookUp ? 77.4 : 81.4} r="1.7" fill="#fff" />
          </g>
        )}

        {/* smile beside the trunk */}
        <path d={mood === 'thinking' ? 'M116 108 q 5 1 9 -1' : 'M82 106 q 6 6 12 0'} stroke="#192B49" strokeWidth="2.4" fill="none" strokeLinecap="round" />

        {/* trunk */}
        <path d={TRUNK[mood]} stroke="#8F86E0" strokeWidth="18" fill="none" strokeLinecap="round" />
        <path className="memo-trunk" d={TRUNK[mood]} stroke="#BDB6F2" strokeWidth="13" fill="none" strokeLinecap="round" />
        <path d={TRUNK[mood]} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.35" strokeDasharray="2 9" />
      </g>

      {/* mood accessories */}
      {mood === 'welcoming' && <Sparks x={150} y={58} />}
      {mood === 'encouraging' && (
        <g className="memo-float">
          <path d="M160 52 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F4C76B" />
          <path d="M176 82 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2z" fill="#F4C76B" />
        </g>
      )}
      {(mood === 'listening' || mood === 'practising') && (
        <g className="memo-bubble">
          <rect x="140" y="26" width="52" height="38" rx="12" fill="#fff" stroke="#C9C4F3" strokeWidth="2" />
          <path d="M150 62 l-6 10 14 -8z" fill="#fff" />
          <g fill="#6259C9">
            <rect className="memo-wave w1" x="153" y="38" width="4" height="14" rx="2" />
            <rect className="memo-wave w2" x="161" y="33" width="4" height="24" rx="2" />
            <rect className="memo-wave w3" x="169" y="36" width="4" height="18" rx="2" />
            <rect className="memo-wave w4" x="177" y="40" width="4" height="10" rx="2" />
          </g>
        </g>
      )}
      {mood === 'thinking' && (
        <g fill="#C9C4F3" className="memo-float">
          <circle cx="150" cy="44" r="5" />
          <circle cx="164" cy="30" r="7" />
          <circle cx="182" cy="16" r="9" />
        </g>
      )}
      {mood === 'celebrating' && (
        <g className="memo-confetti">
          <path d="M134 50 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#F4C76B" />
          <rect x="40" y="24" width="7" height="7" rx="1.5" fill="#BCE9E1" transform="rotate(20 43 27)" />
          <rect x="164" y="30" width="7" height="7" rx="1.5" fill="#6259C9" transform="rotate(-15 167 33)" />
          <circle cx="28" cy="58" r="4" fill="#F4C76B" />
          <circle cx="180" cy="66" r="4" fill="#C9C4F3" />
          <rect x="62" y="12" width="6" height="6" rx="1.5" fill="#F2A7C8" transform="rotate(35 65 15)" />
        </g>
      )}
      {mood === 'reminding' && (
        <g className="memo-float">
          <circle cx="134" cy="48" r="13" fill="#F4C76B" />
          <circle cx="130" cy="44" r="4" fill="#fff" opacity="0.6" />
          <rect x="128" y="59" width="12" height="7" rx="2" fill="#8F86E0" />
          <g stroke="#F4C76B" strokeWidth="2.6" strokeLinecap="round">
            <path d="M134 26 v-6" />
            <path d="M150 34 l5 -4" />
            <path d="M118 34 l-5 -4" />
          </g>
        </g>
      )}
    </svg>
  )
}

function Sparks({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="#F4C76B" strokeWidth="3.4" strokeLinecap="round" className="memo-float">
      <path d={`M${x} ${y} l8 -10`} />
      <path d={`M${x + 10} ${y + 10} l12 -4`} />
      <path d={`M${x - 8} ${y - 4} l-2 -12`} />
    </g>
  )
}
