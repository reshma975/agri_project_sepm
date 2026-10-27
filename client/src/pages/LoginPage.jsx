import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  Sprout,
  User,
  Lock,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  X,
  Eye,
  EyeOff,
  Store,
  ShieldCheck,
  Smartphone,
  Mail,
  Send,
  RefreshCw,
  Sparkles,
  Check,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import PasswordStrengthIndicator, { checkPasswordRules } from '../components/common/PasswordStrengthIndicator';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'FARMER';
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [availableRoles, setAvailableRoles] = useState([]);
  const [detectedUser, setDetectedUser] = useState(null);
  const [detectedToken, setDetectedToken] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot password modal state (Direct OTP screen matching Photo 2 in website dark theme)
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState('OTP'); // 'OTP' | 'NEW_PASSWORD'
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotOtp, setForgotOtp] = useState(['', '', '', '', '', '']);
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState('');
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [deliveredViaEmail, setDeliveredViaEmail] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [remainingAttempts, setRemainingAttempts] = useState(5);
  const [otpAttemptsExhausted, setOtpAttemptsExhausted] = useState(false);
  const [otpExpired, setOtpExpired] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);

  const otpInputsRef = useRef([]);

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `(${m}:${s})`;
  };

  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === 'FARMER') navigate('/farmer/dashboard');
      else if (user.role === 'SHOPKEEPER') navigate('/shopkeeper/dashboard');
      else if (user.role === 'OFFICER') navigate('/officer/dashboard');
    }
  }, [isAuthenticated, user, navigate]);

  // Resend OTP countdown timer
  useEffect(() => {
    let timer;
    if (resendCountdown > 0) {
      timer = setInterval(() => {
        setResendCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCountdown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setAvailableRoles([]);
    setDetectedUser(null);
    setDetectedToken(null);
    setSuccessMsg('');
    setLoading(true);

    const res = await login(identifier.trim(), password, selectedRole);
    setLoading(false);

    if (res.success) {
      if (selectedRole === 'FARMER') navigate('/farmer/dashboard');
      else if (selectedRole === 'SHOPKEEPER') navigate('/shopkeeper/dashboard');
      else if (selectedRole === 'OFFICER') navigate('/officer/dashboard');
    } else {
      setError(res.message || 'Login failed. Please check your credentials.');
      if (res.availableRoles && res.availableRoles.length > 0) {
        setAvailableRoles(res.availableRoles);
      }
      if (res.user) {
        setDetectedUser(res.user);
        setDetectedToken(res.token);
      }
    }
  };

  const resetForgotModalState = () => {
    setForgotStep('OTP');
    setForgotIdentifier('');
    setForgotOtp(['', '', '', '', '', '']);
    setForgotMaskedEmail('');
    setForgotResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setForgotError('');
    setForgotSuccess('');
    setResendCountdown(0);
    setDeliveredViaEmail(false);
    setRemainingAttempts(5);
    setOtpAttemptsExhausted(false);
    setOtpExpired(false);
    setOtpVerified(false);
  };

  const handleOpenForgotModal = async () => {
    const targetId = identifier.trim();
    if (!targetId) {
      setError('Please enter your Username, Mobile Phone, or Email in the box above first, then click Forgot Password.');
      return;
    }
    setError('');
    resetForgotModalState();
    setForgotIdentifier(targetId);
    setForgotLoading(true);

    try {
      const res = await apiClient.post('/auth/forgot-password/send-otp', {
        identifier: targetId,
        role: selectedRole,
      });

      if (res.data.success) {
        setForgotMaskedEmail(res.data.maskedEmail || res.data.email || 'registered email');
        setDeliveredViaEmail(Boolean(res.data.deliveredViaEmail));
        setResendCountdown(45); // 45s countdown matching reference image
        setForgotOtp(['', '', '', '', '', '']);
        setShowForgotModal(true);
        setTimeout(() => {
          otpInputsRef.current[0]?.focus();
        }, 150);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP to registered email. Please verify your details.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Dispatch OTP directly to user's registered email via backend lookup
  const handleSendOtp = async (customId) => {
    const targetId = (typeof customId === 'string' ? customId : forgotIdentifier || identifier).trim();
    if (!targetId) {
      return setForgotError('Please enter your registered username, phone, or email.');
    }

    setForgotError('');
    setForgotSuccess('');
    setForgotLoading(true);
    setOtpAttemptsExhausted(false);
    setOtpExpired(false);
    setOtpVerified(false);
    setRemainingAttempts(5);

    try {
      const res = await apiClient.post('/auth/forgot-password/send-otp', {
        identifier: targetId,
        role: selectedRole,
      });

      if (res.data.success) {
        setForgotMaskedEmail(res.data.maskedEmail || res.data.email || 'registered email');
        setDeliveredViaEmail(Boolean(res.data.deliveredViaEmail));
        setResendCountdown(45);
        setForgotOtp(['', '', '', '', '', '']);
        setTimeout(() => {
          otpInputsRef.current[0]?.focus();
        }, 150);
      }
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Failed to send OTP. Please check your account details.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 2: Verify the 6-digit OTP
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    if (otpAttemptsExhausted || otpExpired || otpVerified) return;

    const fullOtp = forgotOtp.join('').trim();
    if (fullOtp.length !== 6) {
      return setForgotError('Please enter the complete 6-digit OTP code.');
    }

    setForgotError('');
    setForgotSuccess('');
    setForgotLoading(true);

    try {
      const res = await apiClient.post('/auth/forgot-password/verify-otp', {
        identifier: (forgotIdentifier || identifier).trim(),
        role: selectedRole,
        otp: fullOtp,
      });

      if (res.data.success) {
        setOtpVerified(true);
        setForgotResetToken(res.data.resetToken || '');
        setForgotSuccess('OTP verified successfully!');
        // Transition to NEW_PASSWORD after 1.2s to show success state like reference Screen 7
        setTimeout(() => {
          setForgotStep('NEW_PASSWORD');
          setOtpVerified(false);
        }, 1200);
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.attemptsExhausted) {
        setOtpAttemptsExhausted(true);
        setRemainingAttempts(0);
        setForgotOtp(['', '', '', '', '', '']);
        setForgotError('Too many incorrect attempts. Please request a new OTP.');
      } else if (data?.expired) {
        setOtpExpired(true);
        setForgotOtp(['', '', '', '', '', '']);
        setForgotError('This OTP has expired. Please request a new OTP.');
      } else {
        const rem = typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : Math.max(1, remainingAttempts - 1);
        setRemainingAttempts(rem);
        setForgotError(data?.message || `Incorrect OTP entered. Please check the code sent to your registered email (${rem} attempts remaining).`);
        setTimeout(() => {
          otpInputsRef.current[0]?.focus();
          otpInputsRef.current[0]?.select();
        }, 100);
      }
    } finally {
      setForgotLoading(false);
    }
  };

  // Step 3: Save new password with verified token
  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');

    if (newPassword !== confirmNewPassword) {
      return setForgotError('New passwords do not match');
    }

    const { isAllMet } = checkPasswordRules(newPassword);
    if (!isAllMet) {
      return setForgotError('Please ensure your new password satisfies all security requirements shown below.');
    }

    try {
      setForgotLoading(true);
      const res = await apiClient.post('/auth/reset-password', {
        identifier: (forgotIdentifier || identifier).trim(),
        newPassword,
        role: selectedRole,
        resetToken: forgotResetToken,
        otp: forgotOtp.join(''),
      });

      if (res.data.success) {
        setForgotSuccess(res.data.message || 'Password reset successfully!');
        setTimeout(() => {
          setShowForgotModal(false);
          setSuccessMsg('Password reset successfully! Please sign in with your new password.');
          resetForgotModalState();
        }, 1500);
      }
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Failed to reset password. Please check your details.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleOtpDigitChange = (index, value) => {
    const cleanDigits = value.replace(/\D/g, '');
    if (!cleanDigits) {
      const updated = [...forgotOtp];
      updated[index] = '';
      setForgotOtp(updated);
      return;
    }
    const cleanDigit = cleanDigits.slice(-1);
    const updated = [...forgotOtp];
    updated[index] = cleanDigit;
    setForgotOtp(updated);
    setForgotError('');

    if (cleanDigit && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
      otpInputsRef.current[index + 1]?.select();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    // 1. Direct replacement if user presses any number (0-9) - allows rewriting immediately
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      const updated = [...forgotOtp];
      updated[index] = e.key;
      setForgotOtp(updated);
      setForgotError('');
      if (index < 5) {
        otpInputsRef.current[index + 1]?.focus();
        otpInputsRef.current[index + 1]?.select();
      }
      return;
    }

    // 2. Backspace key: clear current digit, or if already empty back up to previous box
    if (e.key === 'Backspace') {
      e.preventDefault();
      const updated = [...forgotOtp];
      if (forgotOtp[index]) {
        updated[index] = '';
        setForgotOtp(updated);
      } else if (index > 0) {
        updated[index - 1] = '';
        setForgotOtp(updated);
        otpInputsRef.current[index - 1]?.focus();
        otpInputsRef.current[index - 1]?.select();
      }
      return;
    }

    // 3. Arrow navigation
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputsRef.current[index - 1]?.focus();
      otpInputsRef.current[index - 1]?.select();
      return;
    }
    if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputsRef.current[index + 1]?.focus();
      otpInputsRef.current[index + 1]?.select();
      return;
    }

    // 4. Delete key: clear current digit
    if (e.key === 'Delete') {
      e.preventDefault();
      const updated = [...forgotOtp];
      updated[index] = '';
      setForgotOtp(updated);
      return;
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const digits = pasted.split('');
    const updated = [...forgotOtp];
    digits.forEach((d, i) => {
      if (i < 6) updated[i] = d;
    });
    setForgotOtp(updated);
    setForgotError('');
    const nextIdx = Math.min(digits.length, 5);
    otpInputsRef.current[nextIdx]?.focus();
    otpInputsRef.current[nextIdx]?.select();
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 py-4 sm:py-6 relative overflow-hidden">
      {/* Background glow & radar rings */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[420px] h-[420px] bg-teal-500/10 rounded-full blur-3xl" />
        <div className="radar-circle w-[300px] h-[300px] border-teal-500/15" />
        <div className="radar-circle w-[500px] h-[500px] border-teal-500/10" />
      </div>

      <div className="max-w-md w-full space-y-4 relative z-10 my-auto">
        <div className="flex items-center justify-between">
          <Link
            to="/select-role"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-teal-300 bg-[#06171c] hover:bg-[#0c242c] border border-teal-500/30 transition-all shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </Link>
          <span className="text-[11px] text-slate-400 font-medium">FarmSetu Secure Portal</span>
        </div>

        {/* Role Selector Segment */}
        <div className="flex items-center justify-center gap-1.5 p-1 bg-[#06151a]/95 rounded-2xl border border-slate-700 shadow-md">
          <button
            type="button"
            onClick={() => { setSelectedRole('FARMER'); setError(''); }}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              selectedRole === 'FARMER'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-[#0c242c]'
            }`}
          >
            <Sprout className="w-3.5 h-3.5" /> Farmer
          </button>
          <button
            type="button"
            onClick={() => { setSelectedRole('SHOPKEEPER'); setError(''); }}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              selectedRole === 'SHOPKEEPER'
                ? 'bg-amber-400 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-[#0c242c]'
            }`}
          >
            <Store className="w-3.5 h-3.5" /> Shopkeeper
          </button>
          <button
            type="button"
            onClick={() => { setSelectedRole('OFFICER'); setError(''); }}
            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              selectedRole === 'OFFICER'
                ? 'bg-cyan-400 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-[#0c242c]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Officer
          </button>
        </div>

        {/* Header */}
        <div className="text-center space-y-1">
          <h2 className="text-2xl sm:text-3xl font-black text-[#2dd4bf] text-glow-teal tracking-tight">
            {selectedRole === 'FARMER' && 'Sign in as Farmer 👨‍🌾'}
            {selectedRole === 'SHOPKEEPER' && 'Sign in as Shopkeeper 🏪'}
            {selectedRole === 'OFFICER' && 'Sign in as Govt Officer 🏛️'}
          </h2>
          <p className="text-xs text-slate-400 font-normal">
            {selectedRole === 'FARMER' && 'Access your digital farm records, crop registration & advisory'}
            {selectedRole === 'SHOPKEEPER' && 'Manage your store inventory, stock verification & pricing'}
            {selectedRole === 'OFFICER' && 'Review land parcels, verify crops & process farm applications'}
          </p>
        </div>

        {/* Login Form */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6 shadow-2xl border border-teal-500/20 bg-[#051419]/90">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="p-3.5 bg-rose-950/70 text-rose-200 rounded-2xl text-xs border border-rose-800/60 space-y-2.5 shadow-md">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                  <span className="font-bold">{error}</span>
                </div>
                {availableRoles.length > 0 && (
                  <div className="pt-2 border-t border-rose-800/40 space-y-2">
                    <span className="text-[11px] text-slate-300 font-semibold block">
                      Switch to your active account portal:
                    </span>
                    <div className="flex flex-wrap gap-2 items-center">
                      {availableRoles.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => { setSelectedRole(r); setError(''); setAvailableRoles([]); }}
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black shadow-sm flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Sprout className="w-3.5 h-3.5" />
                          <span>Switch to {r === 'FARMER' ? 'Farmer Portal 👨‍🌾' : r === 'SHOPKEEPER' ? 'Shopkeeper Portal 🏪' : 'Govt Officer 🏛️'}</span>
                        </button>
                      ))}
                      <Link
                        to={`/register?role=${selectedRole}`}
                        state={{ existingUser: detectedUser, token: detectedToken }}
                        onClick={() => {
                          if (detectedToken) {
                            try {
                              localStorage.setItem('farmsetu_token', detectedToken);
                            } catch (e) {}
                          }
                        }}
                        className="px-3 py-1.5 bg-[#030b0e] hover:bg-[#0c242c] text-teal-300 rounded-xl text-xs font-bold border border-teal-500/40 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Register as {selectedRole === 'SHOPKEEPER' ? 'Shopkeeper' : selectedRole === 'FARMER' ? 'Farmer' : 'Officer'}</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 bg-emerald-950/60 text-emerald-300 rounded-xl text-xs border border-emerald-500/40 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                Username, Mobile Phone, or Email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-teal-400/70 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. 9848012345, ramesh_farmer, or email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#030b0e] border border-teal-900/60 text-white placeholder-slate-500 rounded-2xl focus:bg-[#041217] focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleOpenForgotModal}
                  disabled={loading || forgotLoading}
                  className="text-xs font-semibold text-teal-400 hover:text-teal-300 hover:underline cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {forgotLoading && !showForgotModal ? 'Sending OTP...' : 'Forgot Password?'}
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-teal-400/70 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-[#030b0e] border border-teal-900/60 text-white placeholder-slate-500 rounded-2xl focus:bg-[#041217] focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 outline-none transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-teal-300 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-500 focus:ring-teal-400 border-teal-900 bg-[#030b0e]"
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 btn-glow-primary text-slate-950 font-black rounded-full flex items-center justify-center gap-2 text-sm disabled:opacity-50 cursor-pointer shadow-lg shadow-teal-500/25"
            >
              {loading ? (
                'Authenticating...'
              ) : (
                <>
                  <span>Sign in as {selectedRole === 'FARMER' ? 'Farmer' : selectedRole === 'SHOPKEEPER' ? 'Shopkeeper' : 'Govt Officer'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Registration link for all roles (Farmer, Shopkeeper, Officer) */}
          <div className="mt-4 pt-3.5 border-t border-teal-900/40 text-center text-xs text-slate-400 space-y-1">
            <p>
              <span>Don't have this role registered yet? </span>
              <Link
                to={`/register?role=${selectedRole}`}
                className="font-bold text-teal-400 hover:text-teal-300 hover:underline"
              >
                Register as {selectedRole === 'FARMER' ? 'Farmer' : selectedRole === 'SHOPKEEPER' ? 'Shopkeeper' : 'Govt Officer'}
              </Link>
            </p>
          </div>

        </div>
      </div>

      {/* Interactive Forgot Password Modal in Website Theme (Strictly Email OTP + Photo 2 Layout) */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
          <div className="glass-panel bg-[#051419]/95 rounded-3xl p-6 sm:p-8 max-w-sm sm:max-w-md w-full shadow-2xl border border-teal-500/30 text-white relative space-y-4">
            
            {/* Top Navigation Bar: Back & Close */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (forgotStep === 'NEW_PASSWORD') {
                    setForgotStep('OTP');
                    setForgotError('');
                  } else {
                    setShowForgotModal(false);
                    resetForgotModalState();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-teal-400 hover:text-teal-300 transition-colors cursor-pointer select-none"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(false);
                  resetForgotModalState();
                }}
                className="w-8 h-8 rounded-full bg-[#030b0e] hover:bg-[#0c242c] text-slate-400 hover:text-white flex items-center justify-center border border-teal-900/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            {/* Error Message Alert - Matching Reference Design */}
            {forgotError && (
              <div className="p-3.5 bg-[#2d0e14] text-rose-200 rounded-2xl text-xs sm:text-[13px] border border-rose-900/60 flex items-start gap-2.5 shadow-lg animate-fade-in">
                <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400 mt-0.5" />
                <span className="leading-snug">{forgotError}</span>
              </div>
            )}

            {/* Success Message Alert - Matching Reference Design Screen 7 */}
            {forgotSuccess && (
              <div className="p-3.5 bg-[#092b23] text-emerald-200 rounded-2xl text-xs sm:text-[13px] border border-emerald-600/50 flex items-center gap-2.5 shadow-lg animate-fade-in">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-400" />
                <span className="leading-snug font-medium">{forgotSuccess}</span>
              </div>
            )}

            {/* STEP 1: Enter OTP Screen - Exactly Matching Reference Design Screens 1-8 */}
            {forgotStep === 'OTP' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4 sm:space-y-5">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Enter OTP
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
                    Please enter the 6-digit OTP sent to your registered email
                    {forgotMaskedEmail && (
                      <span className="font-bold text-teal-400 block mt-1">{forgotMaskedEmail}</span>
                    )}
                  </p>
                </div>

                {/* 6 Digit Inputs arranged as 3 boxes, hyphen separator, 3 boxes */}
                <div className="py-1" onPaste={handleOtpPaste}>
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    {/* First 3 digits */}
                    {[0, 1, 2].map((idx) => (
                      <input
                        key={idx}
                        ref={(el) => (otpInputsRef.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="one-time-code"
                        maxLength={1}
                        disabled={otpAttemptsExhausted || otpExpired || otpVerified}
                        value={forgotOtp[idx]}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff', caretColor: '#2dd4bf' }}
                        className={`otp-input text-white w-11 h-14 sm:w-13 sm:h-16 text-center text-2xl sm:text-3xl font-black font-mono rounded-xl border-2 bg-[#030b0e] outline-none transition-all cursor-text select-all ${
                          otpAttemptsExhausted || otpExpired
                            ? 'border-rose-950/60 bg-[#070b0d] opacity-50 cursor-not-allowed'
                            : forgotOtp[idx]
                            ? 'border-teal-400 bg-[#041217] ring-2 ring-teal-400/30 shadow-md shadow-teal-500/10'
                            : idx === 0 && !forgotOtp[0]
                            ? 'border-teal-400 bg-[#041217] ring-2 ring-teal-400/20'
                            : 'border-teal-900/70 hover:border-teal-700/80 focus:border-teal-400 focus:bg-[#041217] focus:ring-2 focus:ring-teal-400/30'
                        }`}
                      />
                    ))}

                    {/* Hyphen Separator matching Reference */}
                    <span className="text-xl sm:text-2xl font-black text-teal-500/60 select-none px-0.5 sm:px-1">—</span>

                    {/* Last 3 digits */}
                    {[3, 4, 5].map((idx) => (
                      <input
                        key={idx}
                        ref={(el) => (otpInputsRef.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="one-time-code"
                        maxLength={1}
                        disabled={otpAttemptsExhausted || otpExpired || otpVerified}
                        value={forgotOtp[idx]}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff', caretColor: '#2dd4bf' }}
                        className={`otp-input text-white w-11 h-14 sm:w-13 sm:h-16 text-center text-2xl sm:text-3xl font-black font-mono rounded-xl border-2 bg-[#030b0e] outline-none transition-all cursor-text select-all ${
                          otpAttemptsExhausted || otpExpired
                            ? 'border-rose-950/60 bg-[#070b0d] opacity-50 cursor-not-allowed'
                            : forgotOtp[idx]
                            ? 'border-teal-400 bg-[#041217] ring-2 ring-teal-400/30 shadow-md shadow-teal-500/10'
                            : 'border-teal-900/70 hover:border-teal-700/80 focus:border-teal-400 focus:bg-[#041217] focus:ring-2 focus:ring-teal-400/30'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Attempts Exhausted Note matching Screen 6 */}
                  {otpAttemptsExhausted && (
                    <p className="text-xs sm:text-sm text-slate-400 text-center font-medium mt-3">
                      Your current OTP is no longer valid.
                    </p>
                  )}
                </div>

                {/* Resend OTP row matching Screens 1-5 */}
                {!otpAttemptsExhausted && !otpExpired && (
                  <div className="text-center text-xs sm:text-sm text-slate-400 pt-0.5">
                    <span>Didn't receive the code? </span>
                    {resendCountdown > 0 ? (
                      <span className="text-slate-400">
                        Resend OTP <span className="font-mono text-teal-400 font-semibold">{formatTimer(resendCountdown)}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendOtp()}
                        disabled={forgotLoading}
                        className="text-teal-400 hover:text-teal-300 hover:underline font-bold transition-colors cursor-pointer"
                      >
                        Resend OTP
                      </button>
                    )}
                  </div>
                )}

                {/* Primary Action Button matching Reference Design */}
                {otpAttemptsExhausted || otpExpired ? (
                  <button
                    type="button"
                    onClick={() => handleSendOtp()}
                    disabled={forgotLoading || resendCountdown > 0}
                    className="w-full py-3.5 px-4 btn-glow-primary text-slate-950 font-black rounded-full text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-teal-500/30 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {forgotLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sending New OTP...</span>
                      </>
                    ) : resendCountdown > 0 ? (
                      <span>Resend OTP {formatTimer(resendCountdown)}</span>
                    ) : (
                      <span>Resend OTP</span>
                    )}
                  </button>
                ) : (
                  <div>
                    <button
                      type="submit"
                      disabled={forgotLoading || forgotOtp.join('').length !== 6 || otpVerified}
                      className={`w-full py-3.5 px-4 font-black rounded-full text-sm sm:text-base flex items-center justify-center gap-2 transition-all ${
                        otpVerified
                          ? 'bg-teal-900/40 text-teal-300/70 cursor-default border border-teal-500/30'
                          : 'btn-glow-primary text-slate-950 cursor-pointer shadow-lg shadow-teal-500/30 disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      {forgotLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <span>Confirm</span>
                      )}
                    </button>

                    {/* Redirecting note matching Screen 7 */}
                    {otpVerified && (
                      <p className="text-xs sm:text-sm text-teal-300 text-center font-medium mt-2 animate-pulse">
                        Redirecting to reset password...
                      </p>
                    )}
                  </div>
                )}
              </form>
            )}

            {/* STEP 2: Set New Password */}
            {forgotStep === 'NEW_PASSWORD' && (
              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    New Password
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                    Email verified! Please enter your new password below.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showForgotNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new strong password"
                      required
                      autoFocus
                      className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-[#030b0e] border border-teal-900/60 text-white rounded-xl focus:border-teal-400 focus:bg-[#041217] focus:ring-2 focus:ring-teal-400/20 outline-none font-mono transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-teal-300 cursor-pointer transition-colors"
                    >
                      {showForgotNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <PasswordStrengthIndicator password={newPassword} />

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showForgotConfirmPassword ? 'text' : 'password'}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      required
                      className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-[#030b0e] border border-teal-900/60 text-white rounded-xl focus:border-teal-400 focus:bg-[#041217] focus:ring-2 focus:ring-teal-400/20 outline-none font-mono transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotConfirmPassword(!showForgotConfirmPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-teal-300 cursor-pointer transition-colors"
                    >
                      {showForgotConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3.5 px-4 btn-glow-primary text-slate-950 font-black rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-teal-500/25 disabled:opacity-50 transition-all mt-2"
                >
                  {forgotLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <span>Confirm &amp; Reset Password</span>
                  )}
                </button>
              </form>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
