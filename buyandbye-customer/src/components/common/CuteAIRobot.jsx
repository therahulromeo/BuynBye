import React from 'react';

/**
 * Cute AI Fashion Robot Mascot for Buy & Bye
 * Supports contextual action variants:
 * - 'wave'    : Waving hello (Navbar AI Stylist link)
 * - 'stylist' : Cool floating fashion stylist with shades (Studio header)
 * - 'talking' : Speaking with speech waves (Chat response bubble)
 * - 'thinking': Deep in thought with chin hand & thought bubbles (Reasoning indicator)
 * - 'approve' : Giving a cheerful thumbs-up (Product Detail match badge)
 * - 'running' : Sprinting forward with pumping arms & legs (AI Stylist loading backdrop)
 */
export default function CuteAIRobot({ size = 36, variant = 'wave', headOnly = false, className = '', style = {} }) {
  const isWave = variant === 'wave';
  const isStylist = variant === 'stylist';
  const isTalking = variant === 'talking';
  const isThinking = variant === 'thinking';
  const isApprove = variant === 'approve';
  const isRunning = variant === 'running';

  const bodyAnimClass = isRunning
    ? 'cute-bot-run-lean'
    : isStylist
    ? 'cute-bot-float'
    : isThinking
    ? 'cute-bot-think-tilt'
    : isWave
    ? 'cute-bot-bounce'
    : isApprove
    ? 'cute-bot-nod'
    : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox={headOnly ? '18 4 80 72' : '0 0 116 104'}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        flexShrink: 0,
        filter: 'drop-shadow(0 2px 5px rgba(37,99,235,0.25))',
        overflow: 'visible',
        ...style,
      }}
    >
      <g className={bodyAnimClass}>
        {/* Antenna */}
        <line x1="58" y1="22" x2="58" y2="10" stroke="#2563EB" strokeWidth="4" strokeLinecap="round" />
        <circle
          cx="58"
          cy="10"
          r="5.5"
          fill="#F59E0B"
          className={isThinking ? 'cute-bot-antenna-pulse' : ''}
        />
        <circle cx="58" cy="10" r="2.5" fill="#FEF08A" />

        {/* Left Arm & Right Arm (hidden when headOnly) */}
        {!headOnly && (
          <>
            {isRunning ? (
              <g className="cute-bot-run-arm-l">
                <path d="M 41 78 Q 28 73 25 83" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="25" cy="84" r="3.8" fill="#F59E0B" />
              </g>
            ) : isThinking ? (
              <g>
                <path d="M 40 78 Q 27 72 37 61" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="38" cy="60" r="4.2" fill="#F59E0B" />
              </g>
            ) : (
              <g>
                <path d="M 40 78 Q 29 82 28 89" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="28" cy="89" r="3.8" fill="#F59E0B" />
              </g>
            )}

            {isRunning && (
              <g className="cute-bot-run-arm-r">
                <path d="M 75 78 Q 89 72 93 82" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="93" cy="83" r="3.8" fill="#F59E0B" />
              </g>
            )}

            {isWave && (
              <g className="cute-bot-wave-arm">
                <path d="M 76 78 Q 92 64 96 43" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="96" cy="41" r="4.6" fill="#F59E0B" />
                <path d="M 103 33 Q 107 37 104 42" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" fill="none" />
              </g>
            )}

            {isApprove && (
              <g className="cute-bot-thumbs-up">
                <path d="M 76 78 Q 91 72 95 57" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <rect x="90" y="51" width="10" height="9" rx="3.5" fill="#F59E0B" />
                <rect x="92.5" y="41" width="5" height="12" rx="2.5" fill="#FDE047" stroke="#D97706" strokeWidth="1" />
                <path
                  d="M 105 38 L 106.5 42 L 110.5 43.5 L 106.5 45 L 105 49 L 103.5 45 L 99.5 43.5 L 103.5 42 Z"
                  fill="#10B981"
                />
              </g>
            )}

            {!isWave && !isApprove && !isRunning && (
              <g>
                <path d="M 76 78 Q 87 82 88 89" stroke="#1D4ED8" strokeWidth="6" strokeLinecap="round" fill="none" />
                <circle cx="88" cy="89" r="3.8" fill="#F59E0B" />
              </g>
            )}
          </>
        )}

        {/* Head (Rounded Cobalt Blue) */}
        <rect x="28" y="22" width="60" height="50" rx="16" fill="#2563EB" />
        <rect x="33" y="24" width="50" height="4" rx="2" fill="#60A5FA" fillOpacity="0.6" />

        {/* Ear Headphone Nodes (Yellow & Slate) */}
        <rect x="22" y="36" width="7" height="22" rx="3.5" fill="#F59E0B" />
        <rect x="24" y="40" width="3" height="14" rx="1.5" fill="#0F172A" />
        <rect x="87" y="36" width="7" height="22" rx="3.5" fill="#F59E0B" />
        <rect x="89" y="40" width="3" height="14" rx="1.5" fill="#0F172A" />

        {/* Dark Visor Screen */}
        <rect x="34" y="30" width="48" height="34" rx="10" fill="#0F172A" />

        {/* Eyes & Sunglasses per variant */}
        {isStylist ? (
          /* Cool golden-rimmed stylist shades */
          <g>
            <rect x="37" y="38" width="18" height="12" rx="4" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.2" />
            <rect x="61" y="38" width="18" height="12" rx="4" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.2" />
            <line x1="55" y1="43" x2="61" y2="43" stroke="#F59E0B" strokeWidth="2.2" />
            <line x1="40" y1="41" x2="45" y2="47" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="64" y1="41" x2="69" y2="47" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ) : isApprove ? (
          /* Joyful ^ ^ happy eyes */
          <g>
            <path d="M 41 46 Q 46 39 51 46" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M 65 46 Q 70 39 75 46" stroke="#60A5FA" strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>
        ) : isThinking ? (
          /* Looking up-right while thinking */
          <g>
            <ellipse cx="48" cy="42" rx="4.2" ry="5.2" fill="#60A5FA" />
            <circle cx="49.5" cy="40.2" r="1.6" fill="#FFFFFF" />
            <ellipse cx="71" cy="42" rx="4.2" ry="5.2" fill="#60A5FA" />
            <circle cx="72.5" cy="40.2" r="1.6" fill="#FFFFFF" />
          </g>
        ) : (
          /* Friendly Glowing Eyes with Highlights (wave & talking) */
          <g>
            <ellipse cx="46" cy="45" rx="4.5" ry="6" fill="#60A5FA" />
            <circle cx="44.5" cy="43" r="1.8" fill="#FFFFFF" />
            <ellipse cx="70" cy="45" rx="4.5" ry="6" fill="#60A5FA" />
            <circle cx="68.5" cy="43" r="1.8" fill="#FFFFFF" />
          </g>
        )}

        {/* Cheerful Blush Marks */}
        <ellipse cx="40" cy="53" rx="3.5" ry="1.8" fill="#FCA5A5" fillOpacity="0.85" />
        <ellipse cx="76" cy="53" rx="3.5" ry="1.8" fill="#FCA5A5" fillOpacity="0.85" />

        {/* Mouth per variant */}
        {isTalking ? (
          /* Expressive open speaking mouth */
          <path
            d="M 52 52 Q 58 61 64 52 Z"
            fill="#FDE047"
            className="cute-bot-talk-mouth"
          />
        ) : isThinking ? (
          /* Thoughtful compact mouth */
          <line x1="54" y1="54" x2="62" y2="54" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
        ) : (
          /* Happy Curved Smile */
          <path
            d={isApprove ? 'M 50 52 Q 58 59 66 52' : 'M 52 53 Q 58 58 64 53'}
            stroke="#FDE047"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {!headOnly && (
          <>
            {/* Gentleman Golden Bowtie */}
            <path d="M 49 75 L 58 71 L 49 67 Z" fill="#F59E0B" />
            <path d="M 67 75 L 58 71 L 67 67 Z" fill="#F59E0B" />
            <circle cx="58" cy="71" r="3" fill="#D97706" />

            {/* Robot Torso */}
            <path
              d="M 44 77 C 44 75, 48 74, 58 74 C 68 74, 72 75, 72 77 L 76 89 C 76 91, 74 93, 70 93 L 46 93 C 42 93, 40 91, 40 89 Z"
              fill="#1D4ED8"
            />
            <rect x="52" y="80" width="12" height="6" rx="2" fill="#2563EB" />
            <circle cx="58" cy="83" r="1.5" fill="#F59E0B" />

            {/* Running Legs & Sneakers for 'running' variant */}
            {isRunning && (
              <g>
                <g className="cute-bot-run-leg-l">
                  <path d="M 49 93 L 44 100" stroke="#1D4ED8" strokeWidth="5.5" strokeLinecap="round" />
                  <ellipse cx="42" cy="101" rx="5.5" ry="3" fill="#F59E0B" />
                </g>
                <g className="cute-bot-run-leg-r">
                  <path d="M 67 93 L 72 100" stroke="#1D4ED8" strokeWidth="5.5" strokeLinecap="round" />
                  <ellipse cx="74" cy="101" rx="5.5" ry="3" fill="#F59E0B" />
                </g>
              </g>
            )}
          </>
        )}
      </g>

      {/* Variant-specific floating effects outside body group */}
      {isRunning && (
        <g className="cute-bot-speed-lines">
          <line x1="6" y1="42" x2="20" y2="42" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="2" y1="54" x2="18" y2="54" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="8" y1="66" x2="21" y2="66" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {isStylist && (
        <path
          d="M 96 14 L 98 19 L 103 21 L 98 23 L 96 28 L 94 23 L 89 21 L 94 19 Z"
          fill="#F59E0B"
          className="cute-bot-sparkle"
        />
      )}

      {isTalking && (
        <g className="cute-bot-speech">
          <path d="M 97 38 Q 103 44 97 50" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M 103 33 Q 112 44 103 55" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      )}

      {isThinking && (
        <g className="cute-bot-thought-dots">
          <circle cx="94" cy="28" r="2.3" fill="#60A5FA" />
          <circle cx="101" cy="20" r="3.2" fill="#2563EB" />
          <circle cx="109" cy="11" r="4.2" fill="#F59E0B" />
        </g>
      )}
    </svg>
  );
}

