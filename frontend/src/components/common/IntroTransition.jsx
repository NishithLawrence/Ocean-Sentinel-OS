import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

export default function IntroTransition({ exiting, onComplete, onExited }) {
  const videoRef = useRef(null)
  const skipRef = useRef(null)
  const startupTimerRef = useRef(null)
  const stallTimerRef = useRef(null)
  const waitingAtRef = useRef(0)
  const playAttemptedRef = useRef(false)
  const activeRef = useRef(false)
  const pauseTimerRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    activeRef.current = true
    clearTimeout(pauseTimerRef.current)
    skipRef.current?.focus()
    startupTimerRef.current = setTimeout(onComplete, 3000)
    if (!playAttemptedRef.current) {
      playAttemptedRef.current = true
      const attempt = video?.play()
      attempt?.catch(() => {
        if (activeRef.current) onComplete()
      })
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onComplete()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      activeRef.current = false
      clearTimeout(startupTimerRef.current)
      clearTimeout(stallTimerRef.current)
      window.removeEventListener('keydown', onKeyDown)
      // StrictMode replays effects in development; pause only on a real unmount.
      pauseTimerRef.current = setTimeout(() => video?.pause(), 0)
    }
  }, [onComplete])

  const clearStall = () => {
    clearTimeout(stallTimerRef.current)
    stallTimerRef.current = null
  }

  const playbackStarted = () => {
    clearTimeout(startupTimerRef.current)
    startupTimerRef.current = null
    clearStall()
  }

  const playbackWaiting = () => {
    if (!stallTimerRef.current) {
      waitingAtRef.current = videoRef.current?.currentTime ?? 0
      stallTimerRef.current = setTimeout(onComplete, 2000)
    }
  }

  const playbackProgressed = () => {
    const video = videoRef.current
    if (video && !video.paused && video.currentTime > waitingAtRef.current + 0.05) {
      clearStall()
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-[100] h-screen w-full overflow-hidden bg-ocean-900 [height:100dvh]"
      initial={{ opacity: 0 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.4, ease: 'easeInOut' }}
      onAnimationComplete={() => { if (exiting) onExited() }}
      role="dialog"
      aria-modal="true"
      aria-label="Ocean introduction"
    >
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}intro.mp4`}
        className="absolute inset-0 h-full w-full object-cover"
        muted
        autoPlay
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        onEnded={onComplete}
        onError={onComplete}
        onPlaying={playbackStarted}
        onTimeUpdate={playbackProgressed}
        onWaiting={playbackWaiting}
        onStalled={playbackWaiting}
      />
      <p className="sr-only" aria-live="polite">Signing you in</p>
      <button
        ref={skipRef}
        type="button"
        onClick={onComplete}
        className="absolute z-10 min-h-11 min-w-11 rounded-full border border-white/25 bg-ocean-950/65 px-5 py-2 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-ocean-950/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        style={{ top: 'calc(1rem + env(safe-area-inset-top))', right: 'calc(1rem + env(safe-area-inset-right))' }}
      >
        Skip intro
      </button>
    </motion.div>
  )
}
