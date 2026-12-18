import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Shield,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import type { AppRoute } from '@/src/components/Navbar';

interface AuthPageProps {
  mode: 'login' | 'signup' | 'teacher-login';
  navigate: (next: AppRoute) => void;
  onAuthTransitionStart?: () => void;
  onAuthTransitionCancel?: () => void;
  onAuthTransitionComplete?: (next: AppRoute) => void;
}

type PasswordStrengthLevel = 'idle' | 'weak' | 'medium' | 'strong';

interface PasswordStrengthResult {
  level: PasswordStrengthLevel;
  score: number;
  ratio: number;
  label: string;
  hint: string;
}

function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      level: 'idle',
      score: 0,
      ratio: 0,
      label: '',
      hint: '',
    };
  }

  const lower = password.toLowerCase();
  const commonWeak =
    lower === 'password' ||
    lower === '123456' ||
    lower === '12345678' ||
    lower === 'qwerty' ||
    lower === 'abcdef' ||
    /^(.)\1+$/.test(password);

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  const len = password.length;

  let points = 0;
  if (len >= 6) points += 1;
  if (len >= 8) points += 1;
  if (len >= 11) points += 1;
  if (hasLower && hasUpper) points += 1;
  if (hasNumber) points += 1;
  if (hasSymbol) points += 1;

  if (len < 6 || commonWeak || points <= 2) {
    return {
      level: 'weak',
      score: 1,
      ratio: len < 4 ? 0.25 : 0.38,
      label: 'Weak password',
      hint:
        len < 6
          ? 'Use at least 6 characters with letters and numbers.'
          : 'Too common — mix uppercase letters, numbers, or a symbol.',
    };
  }

  if (points <= 4) {
    return {
      level: 'medium',
      score: 2,
      ratio: 0.72,
      label: 'Medium strength',
      hint: 'Almost there — add a symbol or extra length for a strong password.',
    };
  }

  return {
    level: 'strong',
    score: 3,
    ratio: 1,
    label: 'Strong password',
    hint: 'Strong. Great mix of characters.',
  };
}

interface ParticleSpec {
  id: number;
  xPct: number;
  yPct: number;
  size: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  duration: number;
  delay: number;
  opacity: number;
  tone: string;
}

const PARTICLE_TONES = ['#C9A860', '#D98A2B', '#0B7A65', '#B47D47'];

function createParticles(count: number): ParticleSpec[] {
  const items: ParticleSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
    const s3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    items.push({
      id: i,
      xPct: 4 + r1 * 92,
      yPct: 4 + r2 * 92,
      size: 2.5 + (i % 4) * 1.1,
      midX: (r3 - 0.5) * 44,
      midY: -18 - r1 * 34,
      endX: (r2 - 0.5) * 64,
      endY: -36 - r3 * 42,
      duration: 13 + (i % 7) * 2.4,
      delay: -(i * 0.9),
      opacity: 0.24 + (i % 4) * 0.08,
      tone: PARTICLE_TONES[i % PARTICLE_TONES.length],
    });
  }
  return items;
}

const PARTICLES = createParticles(26);

const FloatingParticles = React.memo(function FloatingParticles({
  reduced,
}: {
  reduced: boolean | null;
}) {
  return (
    <div
      className="fixed inset-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {PARTICLES.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: `${p.xPct}%`,
            top: `${p.yPct}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.tone,
            willChange: 'transform, opacity',
          }}
          initial={{ opacity: p.opacity * 0.5, scale: 0.9 }}
          animate={
            reduced
              ? { opacity: p.opacity * 0.65 }
              : {
                  x: [0, p.midX, p.endX, p.midX * -0.45, 0],
                  y: [0, p.midY, p.endY, p.midY * 0.55, 0],
                  opacity: [
                    p.opacity * 0.45,
                    p.opacity,
                    p.opacity * 0.65,
                    p.opacity * 0.9,
                    p.opacity * 0.45,
                  ],
                  scale: [0.85, 1.18, 0.95, 1.12, 0.85],
                }
          }
          transition={
            reduced
              ? { duration: 0.2 }
              : {
                  duration: p.duration,
                  delay: p.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
        />
      ))}
    </div>
  );
});

interface ThrownDot {
  id: number;
  startX: number;
  peakX: number;
  peakY: number;
  endX: number;
  endY: number;
  delay: number;
  size: number;
}

const CurvedPasswordUnderline = React.memo(function CurvedPasswordUnderline({
  focused,
  isSignup,
  strength,
  typingTick,
  slingshotPhase,
  reduced,
}: {
  focused: boolean;
  isSignup: boolean;
  strength: PasswordStrengthResult;
  typingTick: number;
  slingshotPhase: 'idle' | 'pull' | 'snap';
  reduced: boolean | null;
}) {
  const [bowed, setBowed] = useState(false);

  useEffect(() => {
    if (typingTick === 0 || reduced) return;
    setBowed(true);
    const id = window.setTimeout(() => setBowed(false), 140);
    return () => window.clearTimeout(id);
  }, [typingTick, reduced]);

  const activeLevel: PasswordStrengthLevel | 'focus' =
    slingshotPhase !== 'idle'
      ? 'weak'
      : isSignup
      ? strength.level !== 'idle'
        ? strength.level
        : focused
        ? 'focus'
        : 'idle'
      : focused || typingTick > 0
      ? 'focus'
      : 'idle';

  const palette = useMemo(() => {
    switch (activeLevel) {
      case 'weak':
        return {
          stroke: '#C4321C',
          progress: slingshotPhase !== 'idle' ? 1 : strength.ratio || 0.36,
        };
      case 'medium':
        return {
          stroke: '#D97706',
          progress: strength.ratio || 0.72,
        };
      case 'strong':
        return {
          stroke: '#16A34A',
          progress: 1,
        };
      case 'focus':
        return {
          stroke: '#0B7A65',
          progress: focused ? 1 : 0.45,
        };
      default:
        return {
          stroke: '#D4CBB6',
          progress: 0,
        };
    }
  }, [activeLevel, focused, slingshotPhase, strength.ratio]);

  // Slingshot & elastic Bezier curves
  const flatPath = 'M 4 8 Q 160 8 316 8';
  const pullPath = 'M 4 6 C 95 25, 225 25, 316 6';
  const snapPath = 'M 4 9 C 100 -3, 220 -3, 316 9';
  const bowedPath =
    activeLevel === 'strong'
      ? 'M 4 7 C 96 15, 224 15, 316 7'
      : activeLevel === 'weak'
      ? 'M 4 9 C 90 15, 230 4, 316 9'
      : 'M 4 7 C 102 14, 218 14, 316 7';

  const restingCurve =
    activeLevel === 'strong'
      ? 'M 4 7 C 96 11, 224 11, 316 7'
      : activeLevel === 'idle'
      ? flatPath
      : 'M 4 7 C 102 10.5, 218 10.5, 316 7';

  const targetCurve =
    slingshotPhase === 'pull'
      ? pullPath
      : slingshotPhase === 'snap'
      ? snapPath
      : bowed
      ? bowedPath
      : restingCurve;

  return (
    <div className="relative w-full h-4 -mt-1.5 px-1 pointer-events-none select-none overflow-visible">
      <svg
        viewBox="0 0 320 18"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cs-pwd-grad-strong" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0B7A65" />
            <stop offset="50%" stopColor="#16A34A" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
          <linearGradient id="cs-pwd-grad-medium" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B45309" />
            <stop offset="50%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#F5A524" />
          </linearGradient>
          <linearGradient id="cs-pwd-grad-focus" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#085446" />
            <stop offset="50%" stopColor="#0B7A65" />
            <stop offset="100%" stopColor="#0FA68A" />
          </linearGradient>
          <linearGradient id="cs-pwd-grad-weak" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="60%" stopColor="#C4321C" />
            <stop offset="100%" stopColor="#E55637" />
          </linearGradient>
        </defs>

        {/* Resting curved track */}
        <motion.path
          d={flatPath}
          animate={{
            d:
              slingshotPhase !== 'idle' || focused || activeLevel !== 'idle'
                ? targetCurve
                : flatPath,
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          fill="none"
          stroke="#DDD2BA"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Soft glow aura curve */}
        <motion.path
          d={flatPath}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={activeLevel === 'strong' || slingshotPhase !== 'idle' ? 5.5 : 4}
          strokeLinecap="round"
          style={{
            filter: activeLevel === 'idle' ? 'none' : 'blur(3.5px)',
          }}
          initial={false}
          animate={{
            d: targetCurve,
            pathLength: palette.progress,
            opacity:
              activeLevel === 'idle'
                ? 0
                : activeLevel === 'strong'
                ? 0.45
                : activeLevel === 'weak'
                ? 0.4
                : 0.28,
          }}
          transition={{
            d:
              slingshotPhase === 'snap'
                ? { type: 'spring', stiffness: 520, damping: 12, mass: 0.5 }
                : { type: 'spring', stiffness: 340, damping: 15, mass: 0.65 },
            pathLength: { type: 'spring', stiffness: 220, damping: 26 },
            opacity: { duration: 0.18 },
          }}
        />

        {/* Crisp foreground elastic curved underline */}
        <motion.path
          d={flatPath}
          fill="none"
          stroke={
            activeLevel === 'strong'
              ? 'url(#cs-pwd-grad-strong)'
              : activeLevel === 'weak'
              ? 'url(#cs-pwd-grad-weak)'
              : activeLevel === 'medium'
              ? 'url(#cs-pwd-grad-medium)'
              : activeLevel === 'focus'
              ? 'url(#cs-pwd-grad-focus)'
              : palette.stroke
          }
          strokeWidth={activeLevel === 'strong' || slingshotPhase !== 'idle' ? 2.8 : 2.4}
          strokeLinecap="round"
          initial={false}
          animate={{
            d: targetCurve,
            pathLength: palette.progress,
            opacity: activeLevel === 'idle' ? 0 : 1,
          }}
          transition={{
            d:
              slingshotPhase === 'snap'
                ? { type: 'spring', stiffness: 560, damping: 11, mass: 0.5 }
                : { type: 'spring', stiffness: 380, damping: 13, mass: 0.6 },
            pathLength: { type: 'spring', stiffness: 240, damping: 25 },
            opacity: { duration: 0.16 },
          }}
        />
      </svg>
    </div>
  );
});

const RING_DOT_COUNT = 18;
const RING_RADIUS = 44;

const SUCCESS_RING_DOTS = Array.from({ length: RING_DOT_COUNT }, (_, idx) => {
  const angle = -Math.PI / 2 + (idx / RING_DOT_COUNT) * Math.PI * 2;
  const startSpreadX = (idx - (RING_DOT_COUNT - 1) / 2) * 8.5;
  return {
    id: idx,
    startX: startSpreadX,
    startY: 78 + (idx % 3) * 6,
    targetX: Math.cos(angle) * RING_RADIUS,
    targetY: Math.sin(angle) * RING_RADIUS,
    delay: idx * 0.018,
  };
});

export function AuthPage({
  mode,
  navigate,
  onAuthTransitionStart,
  onAuthTransitionCancel,
  onAuthTransitionComplete,
}: AuthPageProps) {
  const { signIn, signUpStudent } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [typingTick, setTypingTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Slingshot weak-password throw-out state
  const [slingshotPhase, setSlingshotPhase] = useState<'idle' | 'pull' | 'snap'>('idle');
  const [thrownDots, setThrownDots] = useState<ThrownDot[]>([]);
  const [throwWarning, setThrowWarning] = useState<string | null>(null);
  const throwBatchRef = useRef(0);

  // Multi-stage animated success state ('form' -> 'assembling' -> 'checked' -> 'exiting')
  const [phase, setPhase] = useState<'form' | 'assembling' | 'checked' | 'exiting'>('form');
  const [successMeta, setSuccessMeta] = useState<{
    title: string;
    subtitle: string;
    buttonLabel: string;
    target: AppRoute;
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const isTeacherPortal = mode === 'teacher-login';
  const isSignup = mode === 'signup';

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const registerTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const triggerSlingshotThrowOut = (pwdLength: number, warningMessage: string) => {
    const batch = ++throwBatchRef.current;
    const dotCount = Math.min(Math.max(pwdLength, 5), 14);

    if (shouldReduceMotion) {
      setPassword('');
      setThrowWarning(warningMessage);
      passwordInputRef.current?.focus();
      return;
    }

    // Step 1: Pull down the elastic curved underline like a slingshot
    setSlingshotPhase('pull');
    setThrowWarning(null);

    // Step 2: Snap upward & launch all password dots out in parabolic arcs
    registerTimer(() => {
      if (throwBatchRef.current !== batch) return;
      setSlingshotPhase('snap');

      const dots: ThrownDot[] = Array.from({ length: dotCount }, (_, i) => {
        const progress = dotCount > 1 ? i / (dotCount - 1) : 0.5;
        const startX = -110 + progress * 190;
        const angleFactor = (progress - 0.5) * 2;
        const peakX = startX + angleFactor * 42 + ((i % 3) - 1) * 18;
        const peakY = -75 - (i % 4) * 26 - (1 - Math.abs(angleFactor)) * 34;
        const endX = startX + angleFactor * 165 + (i % 2 === 0 ? 1 : -1) * 28;
        const endY = 120 + (i % 3) * 35;

        return {
          id: batch * 100 + i,
          startX,
          peakX,
          peakY,
          endX,
          endY,
          delay: i * 0.014,
          size: 7 + (i % 3),
        };
      });

      setThrownDots(dots);
      setPassword('');
      setThrowWarning(warningMessage);
      passwordInputRef.current?.focus();
    }, 150);

    // Step 3: Settle underline back to resting red warning state & clean up dots
    registerTimer(() => {
      if (throwBatchRef.current !== batch) return;
      setSlingshotPhase('idle');
    }, 520);

    registerTimer(() => {
      if (throwBatchRef.current !== batch) return;
      setThrownDots([]);
    }, 1050);
  };

  const launchSuccessTransition = (
    title: string,
    subtitle: string,
    buttonLabel: string,
    target: AppRoute
  ) => {
    clearTimers();
    setSuccessMeta({ title, subtitle, buttonLabel, target });

    if (shouldReduceMotion) {
      setPhase('checked');
      registerTimer(() => {
        setPhase('exiting');
        registerTimer(() => {
          if (onAuthTransitionComplete) {
            onAuthTransitionComplete(target);
          } else {
            navigate(target);
          }
        }, 160);
      }, 650);
      return;
    }

    setPhase('assembling');

    registerTimer(() => {
      setPhase('checked');
    }, 640);

    registerTimer(() => {
      setPhase('exiting');
      registerTimer(() => {
        if (onAuthTransitionComplete) {
          onAuthTransitionComplete(target);
        } else {
          navigate(target);
        }
      }, 280);
    }, 1680);
  };

  const handleInstantContinue = () => {
    if (!successMeta) return;
    clearTimers();
    setPhase('exiting');
    registerTimer(() => {
      if (onAuthTransitionComplete) {
        onAuthTransitionComplete(successMeta.target);
      } else {
        navigate(successMeta.target);
      }
    }, 180);
  };

  const handleModeSwitch = (nextMode: 'login' | 'signup' | 'teacher-login') => {
    clearTimers();
    setError(null);
    setInfoMessage(null);
    setThrowWarning(null);
    setThrownDots([]);
    setSlingshotPhase('idle');
    setPhase('form');
    navigate({ page: nextMode });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setThrowWarning(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (isSignup && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    if (!password || password.length < 6) {
      triggerSlingshotThrowOut(
        password.length || 6,
        'Thrown out: use at least 6 characters with letters and numbers.'
      );
      return;
    }

    if (isSignup && strength.level === 'weak') {
      triggerSlingshotThrowOut(
        password.length,
        'Thrown out: too weak. Mix uppercase letters, numbers, or symbols.'
      );
      return;
    }

    setSubmitting(true);
    onAuthTransitionStart?.();

    try {
      if (isSignup) {
        await signUpStudent(fullName, email, password);
        launchSuccessTransition(
          'Account created',
          'Entering your ClassShelf study desk...',
          'Account created',
          { page: 'join' }
        );
      } else {
        const res = await signIn(email, password);
        if (res.isAdmin) {
          launchSuccessTransition(
            "Welcome back, Ma'am",
            'Opening your ClassShelf Faculty Dashboard...',
            'Signed in',
            { page: 'admin' }
          );
        } else {
          if (isTeacherPortal) {
            setInfoMessage('Signed in as a student account. Opening your study desk...');
          }
          launchSuccessTransition(
            'Welcome back',
            'Opening your ClassShelf student desk...',
            'Signed in',
            { page: 'home' }
          );
        }
      }
    } catch (err) {
      onAuthTransitionCancel?.();
      setPhase('form');
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSuccessSequence = phase === 'assembling' || phase === 'checked' || phase === 'exiting';

  return (
    <div className="font-inter relative min-h-screen overflow-hidden study-desk-bg text-navy-ink flex flex-col justify-between selection:bg-[#0B7A65]/20 selection:text-navy-ink">
      {/* Warm Study Desk Bookbinding Ribbon at Very Top (No Blue) */}
      <div
        aria-hidden="true"
        className="relative z-20 h-[3px] w-full"
        style={{
          background:
            'linear-gradient(90deg, #0B7A65 0%, #0FA68A 35%, #F5A524 70%, #E55637 100%)',
        }}
      />

      {/* Warm Soft Paper Ambient Glows (Amber, Parchment & Emerald-Teal — Zero Blue) */}
      <div
        className="fixed inset-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <motion.div
          className="absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full blur-[110px] opacity-40"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 165, 36, 0.28) 0%, rgba(229, 199, 135, 0.16) 55%, transparent 78%)',
            willChange: 'transform, opacity',
          }}
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, 42, -20, 0],
                  y: [0, 30, 14, 0],
                  scale: [1, 1.07, 0.96, 1],
                }
          }
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />

        <motion.div
          className="absolute -bottom-36 -right-20 w-[500px] h-[500px] rounded-full blur-[120px] opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(11, 122, 101, 0.22) 0%, rgba(229, 86, 55, 0.12) 58%, transparent 78%)',
            willChange: 'transform, opacity',
          }}
          animate={
            shouldReduceMotion
              ? undefined
              : {
                  x: [0, -38, 22, 0],
                  y: [0, -28, 16, 0],
                  scale: [1, 0.95, 1.06, 1],
                }
          }
          transition={{ duration: 21, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* Organic Floating Warm Desk Dust Particles */}
      <FloatingParticles reduced={shouldReduceMotion} />

      {/* Top Brand & Role Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleModeSwitch('login')}
          className="flex items-center gap-3 text-left group cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A65] rounded-xl"
        >
          <span className="w-9 h-9 rounded-xl bg-[#0B7A65] text-white flex items-center justify-center font-fraunces font-bold text-[18px] shadow-[0_6px_16px_-4px_rgba(11,122,101,0.45)] transition-transform duration-150 group-hover:-rotate-3 group-hover:scale-105">
            C
          </span>
          <span className="font-fraunces font-bold text-[22px] tracking-tight text-navy-ink">
            ClassShelf
          </span>
        </button>

        {phase === 'form' && (
          <motion.button
            type="button"
            whileHover={shouldReduceMotion ? undefined : { y: -1 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            onClick={() =>
              handleModeSwitch(isTeacherPortal ? 'login' : 'teacher-login')
            }
            className="min-h-10 px-4 rounded-xl border border-[#D8CEB8] bg-[#FFFDF8] hover:bg-white text-sm font-semibold text-navy-ink inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A65]"
          >
            {isTeacherPortal ? (
              <>
                <ArrowLeft className="w-4 h-4 text-[#0B7A65]" aria-hidden="true" />
                <span>Student Sign In</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-[#0B7A65]" aria-hidden="true" />
                <span>Teacher Portal</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#7D725D]" aria-hidden="true" />
              </>
            )}
          </motion.button>
        )}
      </header>

      {/* Centered Warm Manila Study Desk Card */}
      <main className="relative z-10 w-full max-w-lg mx-auto px-4 sm:px-6 py-4 flex-1 flex items-center justify-center">
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 28, scale: 0.95 }}
          animate={
            phase === 'exiting'
              ? { opacity: 0, y: -16, scale: 1.03 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          transition={{
            type: 'spring',
            stiffness: 250,
            damping: 24,
            mass: 0.9,
          }}
          className="relative w-full pt-4"
        >
          {/* Manila Folder Index Tab */}
          <span
            aria-hidden="true"
            className="inline-flex items-center h-6 px-4 rounded-t-lg bg-[#E5C787] border border-b-0 border-[#C9A860] text-[11px] font-semibold text-[#5C4415] ml-6"
          >
            {isTeacherPortal
              ? 'Faculty Desk Access'
              : isSignup
              ? 'New Student Card'
              : 'Student Study Pass'}
          </span>

          <div className="relative rounded-b-[26px] rounded-tr-[26px] bg-[#FFFDF8]/95 backdrop-blur-md border border-[#D8CEB8] shadow-[0_24px_64px_-20px_rgba(68,42,18,0.18),0_2px_8px_rgba(45,34,16,0.06)]">
            <div className="p-6 sm:p-9">
              <AnimatePresence mode="wait">
                {!isSuccessSequence ? (
                  <motion.div
                    key="auth-form-stage"
                    initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.96, y: -8 }
                    }
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-6"
                  >
                    {/* Title & Subtitle */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={mode}
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-2 text-center"
                      >
                        <p className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0B7A65] tracking-wide">
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isTeacherPortal
                              ? 'Faculty Administration · ClassShelf'
                              : 'TY BSc IT · Sem 5 & Sem 6 · MSc IT'}
                          </span>
                        </p>

                        <h1 className="font-fraunces text-[28px] sm:text-[32px] leading-[1.18] font-semibold text-navy-ink tracking-tight text-balance">
                          {isTeacherPortal
                            ? "Welcome back, Ma'am"
                            : isSignup
                            ? 'Create your student shelf'
                            : 'Sign in to your desk'}
                        </h1>

                        <p className="text-sm text-[#5A5243] leading-relaxed max-w-sm mx-auto">
                          {isTeacherPortal
                            ? 'Sign in with your faculty credentials to publish notes and manage classrooms.'
                            : isSignup
                            ? 'Join your college notes library and enter your class code next.'
                            : 'Sign in to open your joined classroom notes and department notices.'}
                        </p>
                      </motion.div>
                    </AnimatePresence>

                    {/* Sliding Pill Switcher (Sign In / Create Account) */}
                    {!isTeacherPortal && (
                      <div
                        className="relative grid grid-cols-2 p-1 rounded-2xl bg-[#EFE7D5] border border-[#D8CEB8]"
                        role="tablist"
                        aria-label="Authentication mode"
                      >
                        {[
                          { key: 'login' as const, label: 'Sign In' },
                          { key: 'signup' as const, label: 'Create Account' },
                        ].map((tab) => {
                          const active = mode === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => handleModeSwitch(tab.key)}
                              className={`relative z-10 min-h-10 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A65] ${
                                active
                                  ? 'text-navy-ink'
                                  : 'text-[#5A5243] hover:text-navy-ink'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="authModePill"
                                  transition={{
                                    type: 'spring',
                                    stiffness: 380,
                                    damping: 30,
                                  }}
                                  className="absolute inset-0 -z-10 rounded-xl bg-[#FFFDF8] border border-[#D8CEB8] shadow-2xs"
                                />
                              )}
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <AnimatePresence initial={false}>
                        {isSignup && (
                          <motion.div
                            key="fullname-field"
                            initial={
                              shouldReduceMotion
                                ? { opacity: 1 }
                                : { opacity: 0, height: 0, y: -8 }
                            }
                            animate={{ opacity: 1, height: 'auto', y: 0 }}
                            exit={
                              shouldReduceMotion
                                ? { opacity: 0 }
                                : { opacity: 0, height: 0, y: -8 }
                            }
                            transition={{
                              duration: 0.24,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="overflow-hidden"
                          >
                            <div className="pb-1">
                              <label
                                htmlFor="auth-fullname"
                                className="block text-xs font-semibold text-navy-ink mb-1.5"
                              >
                                Full name
                              </label>
                              <div className="relative group">
                                <User
                                  className="w-4 h-4 text-[#7D725D] group-focus-within:text-[#0B7A65] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                  aria-hidden="true"
                                />
                                <input
                                  id="auth-fullname"
                                  type="text"
                                  value={fullName}
                                  onChange={(e) => setFullName(e.target.value)}
                                  placeholder="e.g. Aarav Sharma"
                                  autoComplete="name"
                                  required={isSignup}
                                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#FFFDF9] border border-[#D4CBB6] hover:border-[#BBAE93] focus:border-[#0B7A65] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#0B7A65]/15 text-[15px] font-medium text-navy-ink placeholder:text-[#8A7F6B] transition-all duration-150"
                                />
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Email Input */}
                      <div>
                        <label
                          htmlFor="auth-email"
                          className="block text-xs font-semibold text-navy-ink mb-1.5"
                        >
                          Email address
                        </label>
                        <div className="relative group">
                          <Mail
                            className="w-4 h-4 text-[#7D725D] group-focus-within:text-[#0B7A65] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id="auth-email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={
                              isTeacherPortal
                                ? 'faculty@college.edu'
                                : 'student@college.edu'
                            }
                            autoComplete="email"
                            required
                            className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#FFFDF9] border border-[#D4CBB6] hover:border-[#BBAE93] focus:border-[#0B7A65] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#0B7A65]/15 text-[15px] font-medium text-navy-ink placeholder:text-[#8A7F6B] transition-all duration-150"
                          />
                        </div>
                      </div>

                      {/* Password Input with Animated Elastic Slingshot Curved Underline & Thrown Dots */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="auth-password"
                            className="block text-xs font-semibold text-navy-ink"
                          >
                            Password
                          </label>
                          {isSignup && strength.level !== 'idle' && (
                            <motion.span
                              key={strength.level}
                              initial={
                                shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -3 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              className={`text-xs font-semibold inline-flex items-center gap-1 ${
                                strength.level === 'weak'
                                  ? 'text-[#C4321C]'
                                  : strength.level === 'medium'
                                  ? 'text-[#B45309]'
                                  : 'text-[#0B7A65]'
                              }`}
                            >
                              {strength.level === 'weak' && (
                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              {strength.level === 'medium' && (
                                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              {strength.level === 'strong' && (
                                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{strength.label}</span>
                            </motion.span>
                          )}
                        </div>

                        <motion.div
                          className="relative group"
                          animate={
                            slingshotPhase === 'pull' && !shouldReduceMotion
                              ? { y: 4 }
                              : slingshotPhase === 'snap' && !shouldReduceMotion
                              ? { y: -3, x: [0, -4, 4, -2, 0] }
                              : isSignup && strength.level === 'weak' && !shouldReduceMotion
                              ? { x: [0, -3, 3, -1.5, 0] }
                              : { x: 0, y: 0 }
                          }
                          transition={{ duration: 0.25 }}
                        >
                          <Lock
                            className={`w-4 h-4 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                              slingshotPhase !== 'idle' ||
                              (isSignup && strength.level === 'weak')
                                ? 'text-[#C4321C]'
                                : passwordFocused
                                ? isSignup && strength.level === 'medium'
                                  ? 'text-[#B45309]'
                                  : 'text-[#0B7A65]'
                                : 'text-[#7D725D]'
                            }`}
                            aria-hidden="true"
                          />
                          <input
                            ref={passwordInputRef}
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onFocus={() => setPasswordFocused(true)}
                            onBlur={() => setPasswordFocused(false)}
                            onChange={(e) => {
                              setThrowWarning(null);
                              setPassword(e.target.value);
                              setTypingTick((t) => t + 1);
                            }}
                            placeholder={
                              isSignup
                                ? 'Create a strong password'
                                : 'Enter your password'
                            }
                            autoComplete={
                              isSignup ? 'new-password' : 'current-password'
                            }
                            className={`w-full h-12 pl-10 pr-12 rounded-xl bg-[#FFFDF9] border focus:bg-white focus:outline-none text-[15px] font-medium text-navy-ink placeholder:text-[#8A7F6B] transition-colors duration-150 ${
                              slingshotPhase !== 'idle' || throwWarning
                                ? 'border-[#C4321C] focus:border-[#C4321C]'
                                : 'border-[#D4CBB6] hover:border-[#BBAE93] focus:border-[#0B7A65]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-[#6B5F4B] hover:text-navy-ink hover:bg-[#F5EFE0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A65]"
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              <motion.span
                                key={showPassword ? 'hide' : 'show'}
                                initial={
                                  shouldReduceMotion
                                    ? { opacity: 1 }
                                    : { opacity: 0, scale: 0.75, rotate: -15 }
                                }
                                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                                exit={
                                  shouldReduceMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, scale: 0.75, rotate: 15 }
                                }
                                transition={{ duration: 0.14 }}
                                className="flex items-center justify-center"
                              >
                                {showPassword ? (
                                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <Eye className="w-4 h-4" aria-hidden="true" />
                                )}
                              </motion.span>
                            </AnimatePresence>
                          </button>

                          {/* Thrown-Out Weak Password Ink Bullet Particles */}
                          {thrownDots.length > 0 && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30"
                            >
                              {thrownDots.map((dot) => (
                                <motion.span
                                  key={dot.id}
                                  className="absolute rounded-full bg-navy-ink ring-2 ring-[#FFFDF8] shadow-[0_3px_10px_rgba(16,24,40,0.35)]"
                                  style={{ width: dot.size, height: dot.size }}
                                  initial={{
                                    x: dot.startX,
                                    y: 0,
                                    scale: 0.85,
                                    opacity: 1,
                                  }}
                                  animate={{
                                    x: [dot.startX, dot.peakX, dot.endX],
                                    y: [0, dot.peakY, dot.endY],
                                    scale: [0.85, 1.25, 0.35],
                                    opacity: [1, 1, 0],
                                  }}
                                  transition={{
                                    duration: 0.82,
                                    delay: dot.delay,
                                    times: [0, 0.42, 1],
                                    ease: ['easeOut', 'easeIn'],
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </motion.div>

                        {/* Custom Animated Elastic Slingshot Curved Underline */}
                        <CurvedPasswordUnderline
                          focused={passwordFocused}
                          isSignup={isSignup}
                          strength={strength}
                          typingTick={typingTick}
                          slingshotPhase={slingshotPhase}
                          reduced={shouldReduceMotion}
                        />

                        {/* Live Password Strength or Slingshot Throw-Out Warning */}
                        <AnimatePresence mode="wait">
                          {throwWarning ? (
                            <motion.p
                              key="thrown-out-warning"
                              role="alert"
                              initial={
                                shouldReduceMotion
                                  ? { opacity: 1 }
                                  : { opacity: 0, y: -4 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.18 }}
                              className="text-xs mt-1 flex items-start gap-1.5 font-medium text-[#C4321C]"
                            >
                              <AlertTriangle
                                className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C4321C]"
                                aria-hidden="true"
                              />
                              <span>{throwWarning}</span>
                            </motion.p>
                          ) : (
                            isSignup &&
                            strength.level !== 'idle' && (
                              <motion.p
                                key={strength.level}
                                initial={
                                  shouldReduceMotion
                                    ? { opacity: 1 }
                                    : { opacity: 0, y: -4 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={
                                  shouldReduceMotion
                                    ? { opacity: 0 }
                                    : { opacity: 0, y: -4 }
                                }
                                transition={{ duration: 0.18 }}
                                className={`text-xs mt-1 flex items-start gap-1.5 font-medium ${
                                  strength.level === 'weak'
                                    ? 'text-[#C4321C]'
                                    : strength.level === 'medium'
                                    ? 'text-[#925400]'
                                    : 'text-[#0B7A65]'
                                }`}
                              >
                                <span>{strength.hint}</span>
                              </motion.p>
                            )
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Error Message */}
                      <AnimatePresence>
                        {error && (
                          <motion.div
                            role="alert"
                            initial={
                              shouldReduceMotion
                                ? { opacity: 1 }
                                : { opacity: 0, y: -6, scale: 0.98 }
                            }
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={
                              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
                            }
                            transition={{ duration: 0.2 }}
                            className="rounded-xl bg-light-error-container border border-light-error/30 p-3.5 flex items-start gap-2.5 text-sm text-light-on-error-container"
                          >
                            <AlertCircle
                              className="w-4 h-4 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{error}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Info Message */}
                      <AnimatePresence>
                        {infoMessage && (
                          <motion.div
                            role="status"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className="rounded-xl bg-light-secondary-container border border-light-secondary/30 p-3.5 flex items-start gap-2.5 text-sm text-light-on-secondary-container"
                          >
                            <ShieldCheck
                              className="w-4 h-4 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{infoMessage}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Submit CTA with Hover, Press & Loading Animations (Warm Emerald-Teal — Zero Blue) */}
                      <motion.button
                        type="submit"
                        disabled={submitting || slingshotPhase !== 'idle'}
                        whileHover={
                          submitting || shouldReduceMotion
                            ? undefined
                            : { y: -1.5, scale: 1.01 }
                        }
                        whileTap={
                          submitting || shouldReduceMotion
                            ? undefined
                            : { scale: 0.975, y: 0.5 }
                        }
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                        className="group relative w-full min-h-12 px-6 rounded-xl bg-gradient-to-r from-[#0B7A65] via-[#0E8F76] to-[#085446] hover:from-[#0E8F76] hover:via-[#11A386] hover:to-[#0B7A65] disabled:opacity-70 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 overflow-hidden cursor-pointer shadow-[0_12px_26px_-8px_rgba(11,122,101,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7A65] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8]"
                      >
                        {!submitting && !shouldReduceMotion && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                          />
                        )}

                        {submitting ? (
                          <>
                            <motion.span
                              aria-hidden="true"
                              animate={{ rotate: 360 }}
                              transition={{
                                duration: 0.85,
                                repeat: Infinity,
                                ease: 'linear',
                              }}
                              className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white inline-block"
                            />
                            <span>
                              {isSignup ? 'Creating account...' : 'Signing in...'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span>
                              {isTeacherPortal
                                ? 'Sign In to Teacher Portal'
                                : isSignup
                                ? 'Create Account'
                                : 'Sign In'}
                            </span>
                            <ArrowRight
                              className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </motion.button>
                    </form>

                    {/* Login / Signup Switch Footer */}
                    <div className="pt-4 border-t border-dashed border-[#DFD5C0] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B5F4B]">
                      {isTeacherPortal ? (
                        <>
                          <span>Verified via faculty directory on sign in.</span>
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('login')}
                            className="font-semibold text-[#0B7A65] hover:text-navy-ink transition-colors cursor-pointer"
                          >
                            Back to Student Login
                          </button>
                        </>
                      ) : isSignup ? (
                        <>
                          <span>Already have an account?</span>
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('login')}
                            className="font-semibold text-[#0B7A65] hover:text-navy-ink transition-colors cursor-pointer"
                          >
                            Log in instead
                          </button>
                        </>
                      ) : (
                        <>
                          <span>New student in TY BSc IT or MSc IT?</span>
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('signup')}
                            className="font-semibold text-[#0B7A65] hover:text-navy-ink transition-colors cursor-pointer"
                          >
                            Create an account
                          </button>
                        </>
                      )}
                    </div>
                  </motion.div>
                ) : (
                  /* Animated Dot-Ring Assembly -> Green Circular Checkmark Success State */
                  <motion.div
                    key="auth-success-stage"
                    initial={
                      shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className="py-4 px-2 flex flex-col items-center text-center space-y-6"
                  >
                    <div className="relative flex items-center justify-center w-36 h-36">
                      {/* Soft emerald glow backdrop */}
                      <motion.div
                        aria-hidden="true"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{
                          scale: phase === 'checked' ? 1.08 : 0.85,
                          opacity: phase === 'checked' ? 1 : 0.45,
                        }}
                        transition={{ duration: 0.4 }}
                        className="absolute inset-4 rounded-full bg-[#16A34A]/15 blur-md"
                      />

                      {/* Expanding emerald ripple rings on checkmark snap */}
                      {phase === 'checked' && !shouldReduceMotion && (
                        <>
                          <motion.span
                            aria-hidden="true"
                            initial={{ scale: 0.72, opacity: 0.65 }}
                            animate={{ scale: 1.5, opacity: 0 }}
                            transition={{ duration: 0.9, ease: 'easeOut' }}
                            className="absolute inset-4 rounded-full border-2 border-[#16A34A]/65"
                          />
                          <motion.span
                            aria-hidden="true"
                            initial={{ scale: 0.76, opacity: 0.45 }}
                            animate={{ scale: 1.8, opacity: 0 }}
                            transition={{ duration: 1.1, delay: 0.1, ease: 'easeOut' }}
                            className="absolute inset-4 rounded-full border border-[#0B7A65]/45"
                          />
                        </>
                      )}

                      {/* Dark-ink / emerald password dots flying up into circular ring */}
                      {!shouldReduceMotion &&
                        SUCCESS_RING_DOTS.map((dot) => (
                          <motion.span
                            key={dot.id}
                            aria-hidden="true"
                            className="absolute w-2 h-2 rounded-full bg-navy-ink ring-2 ring-[#FFFDF8] shadow-[0_2px_6px_rgba(16,24,40,0.28)]"
                            initial={{
                              x: dot.startX,
                              y: dot.startY,
                              scale: 0.75,
                              opacity: 0.95,
                            }}
                            animate={
                              phase === 'assembling'
                                ? {
                                    x: dot.targetX,
                                    y: dot.targetY,
                                    scale: 1,
                                    opacity: 1,
                                  }
                                : {
                                    x: dot.targetX * 0.85,
                                    y: dot.targetY * 0.85,
                                    scale: 0,
                                    opacity: 0,
                                  }
                            }
                            transition={
                              phase === 'assembling'
                                ? {
                                    type: 'spring',
                                    stiffness: 260,
                                    damping: 20,
                                    delay: dot.delay,
                                  }
                                : {
                                    duration: 0.24,
                                    delay: dot.delay * 0.35,
                                    ease: 'easeIn',
                                  }
                            }
                          />
                        ))}

                      {/* Animated Green Circular Ring + Checkmark */}
                      <motion.svg
                        viewBox="0 0 112 112"
                        className="relative w-28 h-28 overflow-visible"
                        animate={
                          phase === 'checked' && !shouldReduceMotion
                            ? { scale: [0.94, 1.07, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        aria-hidden="true"
                      >
                        <motion.circle
                          cx="56"
                          cy="56"
                          r={RING_RADIUS}
                          fill={
                            phase === 'checked'
                              ? 'rgba(11, 122, 101, 0.12)'
                              : 'rgba(11, 122, 101, 0.03)'
                          }
                          stroke="#16A34A"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          transform="rotate(-90 56 56)"
                          initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{
                            duration: shouldReduceMotion ? 0.1 : 0.62,
                            delay: shouldReduceMotion ? 0 : 0.16,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />

                        {phase === 'checked' && (
                          <motion.path
                            d="M 38 57 L 51 69 L 75 43"
                            fill="none"
                            stroke="#0B7A65"
                            strokeWidth="5.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{
                              duration: shouldReduceMotion ? 0.1 : 0.34,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                          />
                        )}
                      </motion.svg>
                    </div>

                    <div className="space-y-1.5">
                      <motion.h2
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2, duration: 0.28 }}
                        className="font-fraunces text-2xl sm:text-[26px] font-semibold text-navy-ink"
                      >
                        {successMeta?.title || 'Account created'}
                      </motion.h2>
                      <motion.p
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.28, duration: 0.28 }}
                        className="text-sm text-[#5A5243]"
                      >
                        {successMeta?.subtitle || 'Opening your ClassShelf desk...'}
                      </motion.p>
                    </div>

                    {/* Anchored Confirmation Button */}
                    <motion.button
                      type="button"
                      onClick={handleInstantContinue}
                      whileHover={shouldReduceMotion ? undefined : { scale: 1.01 }}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                      className="w-full min-h-12 px-6 rounded-xl bg-gradient-to-r from-[#15803D] via-[#16A34A] to-[#0B7A65] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_12px_26px_-8px_rgba(22,163,74,0.45)] cursor-pointer"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{successMeta?.buttonLabel || 'Account created'}</span>
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 text-center text-xs sm:text-sm text-[#5A5243]">
        ClassShelf · Department of Information Technology
      </footer>
    </div>
  );
}
