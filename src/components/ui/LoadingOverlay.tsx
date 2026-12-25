import React from 'react'
import { createPortal } from 'react-dom'

interface LoadingOverlayProps {
  isVisible: boolean
  message?: string
}

/**
 * Premium animated loading overlay component
 * Prevents user interactions while loading
 * Features elaborate SVG animations with smooth transitions
 */
const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  isVisible,
  message = 'Loading...'
}) => {
  if (!isVisible) return null

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-gradient-to-br from-black/70 via-slate-900/60 to-black/70 backdrop-blur-xl">
      {/* Premium card design */}
      <div className="relative">
        {/* Multi-layer glow effects */}
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-600/50 via-purple-600/50 to-cyan-600/50 rounded-3xl blur-3xl animate-pulse opacity-80" />
        <div className="absolute -inset-2 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-pink-500/20 rounded-3xl blur-2xl" />

        {/* Main content card */}
        <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-3xl shadow-2xl border border-blue-500/30 p-16 flex flex-col items-center gap-8 min-w-[420px] backdrop-blur-xl overflow-hidden">
          
          {/* Background decorative elements */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-gradient-to-br from-blue-500/5 to-purple-500/5 rounded-full blur-2xl -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute bottom-0 right-0 w-40 h-40 bg-gradient-to-tl from-cyan-500/5 to-blue-500/5 rounded-full blur-3xl translate-x-1/4 translate-y-1/4" />

          {/* Premium spinner wrapper with decorative rings */}
          <div className="relative w-32 h-32 flex items-center justify-center">
            {/* Outer stationary decorative circles */}
            <svg className="absolute w-full h-full" viewBox="0 0 128 128">
              <defs>
                <linearGradient id="outerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
                  <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.3" />
                </linearGradient>
                <linearGradient id="innerGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.6" />
                </linearGradient>
                <linearGradient id="pulseGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>

              {/* Background decorative circles - stationary */}
              <circle
                cx="64"
                cy="64"
                r="62"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-blue-500/15"
              />
              <circle
                cx="64"
                cy="64"
                r="48"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-purple-500/10"
              />

              {/* Outer rotating ring with gradient dash */}
              <circle
                cx="64"
                cy="64"
                r="54"
                fill="none"
                stroke="url(#outerGradient)"
                strokeWidth="3"
                strokeDasharray="30 80"
                strokeLinecap="round"
                className="animate-spin"
                style={{ animationDuration: '2.5s' }}
              />

              {/* Middle rotating ring (counter-rotation) */}
              <circle
                cx="64"
                cy="64"
                r="40"
                fill="none"
                stroke="url(#innerGradient)"
                strokeWidth="2.5"
                strokeDasharray="25 60"
                strokeLinecap="round"
                className="animate-spin"
                style={{ animationDuration: '3.5s', animationDirection: 'reverse' }}
              />

              {/* Pulsing accent circle */}
              <circle
                cx="64"
                cy="64"
                r="30"
                fill="none"
                stroke="url(#pulseGradient)"
                strokeWidth="1.5"
                strokeDasharray="8 20"
                strokeLinecap="round"
                opacity="0.6"
                className="animate-pulse"
              />

              {/* Rotating dots around outer circle */}
              <g className="animate-spin" style={{ animationDuration: '4s' }}>
                <circle cx="64" cy="12" r="2" fill="#3b82f6" opacity="0.8" />
                <circle cx="116" cy="64" r="2" fill="#8b5cf6" opacity="0.6" />
                <circle cx="64" cy="116" r="2" fill="#06b6d4" opacity="0.8" />
                <circle cx="12" cy="64" r="2" fill="#3b82f6" opacity="0.6" />
              </g>
            </svg>

            {/* Center premium pulse element with shadow */}
            <div className="absolute w-4 h-4 rounded-full bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 shadow-2xl shadow-blue-500/70 animate-pulse" />
            
            {/* Inner glow effect */}
            <div className="absolute w-6 h-6 rounded-full bg-gradient-to-r from-blue-500/30 to-purple-500/30 blur-md animate-pulse" style={{ animationDuration: '1.5s' }} />
          </div>

          {/* Text section with enhanced styling */}
          <div className="text-center space-y-5 relative z-10">
            {/* Main message */}
            <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-200 via-purple-200 to-cyan-200 tracking-wide">
              {message}
            </p>

            {/* Animated loading dots */}
            <div className="flex justify-center items-center gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-blue-400 to-purple-400 shadow-lg shadow-blue-500/50"
                  style={{
                    animation: `${i === 1 ? 'bounce' : 'pulse'} 1s infinite`,
                    animationDelay: `${i * 0.15}s`,
                    opacity: 0.5 + i * 0.15
                  }}
                />
              ))}
            </div>

            {/* Subtle loading text */}
            <p className="text-xs text-blue-300/60 font-medium tracking-widest uppercase">
              Processing data
            </p>
          </div>

          {/* Bottom accent bar */}
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />
        </div>

        {/* Bottom glow effect */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-6 w-40 h-24 bg-gradient-to-t from-blue-600/20 via-purple-600/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      </div>

      <style>{`
        @keyframes bounce {
          0%, 100% { 
            transform: translateY(0);
            opacity: 0.5;
          }
          50% { 
            transform: translateY(-10px);
            opacity: 1;
          }
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 0.4;
            transform: scale(1);
          }
          50% {
            opacity: 0.8;
            transform: scale(1.1);
          }
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        .animate-spin {
          animation: spin linear infinite;
        }

        .animate-pulse {
          animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
      `}</style>
    </div>,
    document.body
  )
}

export default LoadingOverlay



