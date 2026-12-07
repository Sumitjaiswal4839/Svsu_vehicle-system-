'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface GuardOtpItem {
  id: string;
  purpose: 'REGISTER' | 'RESET_PASSWORD';
  rollNo: string;
  studentName: string;
  vehicleNo: string;
  faculty: string | null;
  course: string | null;
  semester: string | null;
  email: string | null;
  selfiePhoto: string | null;
  idCardFront: string | null;
  status: 'PENDING' | 'APPROVED' | 'VERIFIED';
  approvedBy: string | null;
  approvedAt: string | null;
  expiresAt: string;
  createdAt: string;
  otpCode: string | null;
}

type FilterType = 'ALL' | 'RESET_PASSWORD' | 'REGISTER';

function formatCountdown(expiresAt: string, nowMs: number): string {
  const remainingSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function OtpDeskPage() {
  const [requests, setRequests] = useState<GuardOtpItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; label: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadRequests = useCallback(async () => {
    try {
      const res = await fetch('/api/guard/otp-requests', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load OTP requests');
      }
      const data = await res.json();
      setRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to load OTP desk');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
    const poll = setInterval(loadRequests, 4000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadRequests]);

  const handleAction = async (requestId: string, action: 'APPROVE' | 'REJECT') => {
    setBusyId(requestId);
    try {
      const res = await fetch('/api/guard/otp-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Action failed');
      }
      toast.success(
        action === 'APPROVE'
          ? 'Identity verified — share the 6-digit OTP with the student.'
          : 'Verification request rejected.'
      );
      await loadRequests();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update request');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyOtp = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('OTP copied to clipboard');
    } catch {
      toast.info(`OTP: ${code}`);
    }
  };

  const filteredRequests = useMemo(() => {
    if (filter === 'ALL') return requests;
    return requests.filter((item) => item.purpose === filter);
  }, [filter, requests]);

  const pendingCount = useMemo(
    () => requests.filter((item) => item.status === 'PENDING').length,
    [requests]
  );

  return (
    <main className="min-h-screen bg-background text-foreground p-4 md:p-8 pt-24 md:pt-28 pb-20 relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 right-[-10%] h-96 w-96 rounded-full bg-indigo-500/10 blur-[120px]" />
        <div className="absolute bottom-[-15%] left-[-10%] h-96 w-96 rounded-full bg-sky-500/10 blur-[120px]" />
      </div>

      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="max-w-lg w-full bg-card border rounded-[2rem] p-5 space-y-3 shadow-2xl"
            style={{ borderColor: 'var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-widest opacity-70">
                {zoomPhoto.label}
              </p>
              <button
                onClick={() => setZoomPhoto(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl bg-foreground/5 hover:bg-foreground/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={zoomPhoto.src}
              alt={zoomPhoto.label}
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-950/90"
            />
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto space-y-6">
        <header
          className="bg-card/90 backdrop-blur-xl border rounded-[2rem] p-6 md:p-7 shadow-[0_20px_50px_rgba(15,23,42,0.06)] dark:shadow-none flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="space-y-1.5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 text-xs font-bold opacity-60 hover:opacity-100 hover:text-[color:var(--accent)] transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Security Console
            </Link>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight flex flex-wrap items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-[color:var(--accent)]">
                <KeyRound className="w-5 h-5" />
              </span>
              Guard OTP Verification Desk
              {pendingCount > 0 && (
                <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  {pendingCount} Pending
                </span>
              )}
            </h1>
            <p className="text-xs md:text-sm opacity-70 max-w-2xl">
              Verify the student&apos;s face, physical SVSU ID card, and vehicle details before
              revealing the 6-digit OTP for registration or password reset.
            </p>
          </div>

          <button
            onClick={() => loadRequests()}
            className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-foreground/[0.04] hover:bg-indigo-500/10 hover:text-[color:var(--accent)] border text-xs font-black uppercase tracking-widest transition-all"
            style={{ borderColor: 'var(--border)' }}
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </header>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'ALL', label: `All (${requests.length})` },
              {
                key: 'RESET_PASSWORD',
                label: `Password Reset (${requests.filter((r) => r.purpose === 'RESET_PASSWORD').length})`,
              },
              {
                key: 'REGISTER',
                label: `New Registration (${requests.filter((r) => r.purpose === 'REGISTER').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2.5 rounded-full text-xs font-bold tracking-wide transition-all border ${
                filter === tab.key
                  ? 'bg-[color:var(--accent)] text-white border-transparent shadow-lg shadow-indigo-500/25'
                  : 'bg-card/85 opacity-75 hover:opacity-100 hover:text-[color:var(--accent)]'
              }`}
              style={filter === tab.key ? undefined : { borderColor: 'var(--border)' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div
            className="bg-card/90 border rounded-[2rem] p-12 text-center text-sm opacity-70 shadow-[0_20px_50px_rgba(15,23,42,0.05)] dark:shadow-none"
            style={{ borderColor: 'var(--border)' }}
          >
            Loading verification requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div
            className="bg-card/90 border rounded-[2rem] p-12 text-center space-y-2 shadow-[0_20px_50px_rgba(15,23,42,0.05)] dark:shadow-none"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-[color:var(--accent)] flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="font-bold">No active OTP verification requests</p>
            <p className="text-xs opacity-65 max-w-md mx-auto">
              New registration and forgot-password requests from the student app will appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredRequests.map((item) => {
              const isReset = item.purpose === 'RESET_PASSWORD';
              const isRevealed = Boolean(item.otpCode);

              return (
                <div
                  key={item.id}
                  className={`bg-card/95 backdrop-blur-xl border rounded-[2rem] p-6 space-y-5 shadow-[0_20px_50px_rgba(15,23,42,0.06)] dark:shadow-none transition-all ${
                    isRevealed ? 'ring-2 ring-emerald-500/30' : ''
                  }`}
                  style={{ borderColor: isRevealed ? 'rgba(16, 185, 129, 0.45)' : 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide border ${
                          isReset
                            ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                            : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30'
                        }`}
                      >
                        {isReset ? (
                          <KeyRound className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        {isReset ? 'Password Reset' : 'New Registration'}
                      </span>

                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold tracking-wide border ${
                          isRevealed
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : 'bg-foreground/[0.04] opacity-75'
                        }`}
                        style={isRevealed ? undefined : { borderColor: 'var(--border)' }}
                      >
                        {item.status === 'VERIFIED'
                          ? 'OTP Verified by Student'
                          : isRevealed
                          ? 'Identity Verified'
                          : 'Awaiting Guard Check'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold opacity-70 rounded-full px-2.5 py-1 bg-foreground/[0.04]">
                      <Clock className="w-3.5 h-3.5 text-[color:var(--accent)]" />
                      {formatCountdown(item.expiresAt, nowMs)}
                    </div>
                  </div>

                  {/* Verification Photos */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={!item.selfiePhoto}
                      onClick={() =>
                        item.selfiePhoto &&
                        setZoomPhoto({
                          src: item.selfiePhoto,
                          label: `${item.studentName} • Selfie`,
                        })
                      }
                      className="rounded-2xl border bg-background/70 overflow-hidden aspect-[4/3] flex flex-col items-center justify-center relative group disabled:cursor-default"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {item.selfiePhoto ? (
                        <>
                          <img
                            src={item.selfiePhoto}
                            alt={`${item.studentName} selfie`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold">
                            Selfie · Zoom
                          </span>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 opacity-50 text-xs">
                          <User className="w-6 h-6" />
                          <span>No selfie</span>
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={!item.idCardFront}
                      onClick={() =>
                        item.idCardFront &&
                        setZoomPhoto({
                          src: item.idCardFront,
                          label: `${item.studentName} • College ID`,
                        })
                      }
                      className="rounded-2xl border bg-background/70 overflow-hidden aspect-[4/3] flex flex-col items-center justify-center relative disabled:cursor-default"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {item.idCardFront ? (
                        <>
                          <img
                            src={item.idCardFront}
                            alt={`${item.studentName} ID card`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold">
                            ID Card · Zoom
                          </span>
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 opacity-50 text-xs">
                          <ShieldCheck className="w-6 h-6" />
                          <span>Check physical ID</span>
                        </div>
                      )}
                    </button>
                  </div>

                  {/* Student Details */}
                  <div
                    className="grid grid-cols-2 gap-3 bg-background/60 border rounded-2xl p-4 text-xs"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                        Student Name
                      </p>
                      <p className="font-bold text-sm mt-0.5">{item.studentName}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                        Roll Number
                      </p>
                      <p className="font-bold mt-0.5">{item.rollNo}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                        Vehicle Number
                      </p>
                      <p className="font-black text-[color:var(--accent)] mt-0.5">
                        {item.vehicleNo}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                        Course / Sem
                      </p>
                      <p className="font-semibold truncate mt-0.5">
                        {[item.course, item.semester].filter(Boolean).join(' · ') || 'N/A'}
                      </p>
                    </div>
                    {item.faculty && (
                      <div className="col-span-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                          Faculty
                        </p>
                        <p className="font-semibold mt-0.5">{item.faculty}</p>
                      </div>
                    )}
                    {item.email && (
                      <div className="col-span-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                          Email
                        </p>
                        <p className="font-semibold mt-0.5">{item.email}</p>
                      </div>
                    )}
                  </div>

                  {/* Guard Action / OTP Display */}
                  {isRevealed && item.otpCode ? (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
                          6-Digit Guard OTP (Share verbally with student)
                        </p>
                        <p className="text-3xl font-black tracking-[0.35em] mt-1">
                          {item.otpCode}
                        </p>
                        {item.approvedBy && (
                          <p className="text-[11px] opacity-65 mt-1">
                            Verified by {item.approvedBy}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyOtp(item.otpCode!)}
                        className="p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition-colors"
                        title="Copy OTP"
                      >
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleAction(item.id, 'REJECT')}
                        className="flex-1 py-3.5 px-4 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-700 dark:text-red-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleAction(item.id, 'APPROVE')}
                        className="flex-[2] py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Verify Identity &amp; Reveal OTP
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
