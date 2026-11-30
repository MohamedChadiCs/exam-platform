import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Clock, ShieldAlert, Send, AlertTriangle,
  ArrowUp, ArrowDown, FileText, BookOpen, Award, CheckCircle2, Maximize2, Lock,
  Music, Video, Paperclip, ZoomIn, X
} from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import Alert from '../components/Alert';
import CodeMorph from '../components/CodeMorph';

// Convert number to Roman numerals for classical Oxford examination tripos style
function toRoman(num) {
  if (!num || num < 1) return String(num);
  const lookup = [
    ['M', 1000], ['CM', 900], ['D', 500], ['CD', 400],
    ['C', 100], ['XC', 90], ['L', 50], ['XL', 40],
    ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]
  ];
  let roman = '';
  let n = num;
  for (const [letter, val] of lookup) {
    while (n >= val) {
      roman += letter;
      n -= val;
    }
  }
  return roman || String(num);
}

export default function TakeExam() {
  const { sessionId } = useParams();
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [activeExerciseIdx, setActiveExerciseIdx] = useState(0);
  const [paperViewMode, setPaperViewMode] = useState('single'); // 'single' | 'double'
  const [answers, setAnswers] = useState({});
  const [saveStatus, setSaveStatus] = useState('saved'); // 'saving' | 'saved' | 'error'
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [zoomImage, setZoomImage] = useState(null);
  const [securityWarnings, setSecurityWarnings] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);
  const [terminatedReason, setTerminatedReason] = useState(null);
  const [pasteWarning, setPasteWarning] = useState(false);

  const seqRef = useRef(1);
  const enteredFullscreenRef = useRef(!!document.fullscreenElement);
  const terminatingRef = useRef(false);
  const pasteTimerRef = useRef(null);

  async function enterFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      enteredFullscreenRef.current = true;
      setIsFullscreen(true);
    } catch {
      // Browser may block if not triggered by direct user gesture
    }
  }

  // Load session & questions
  async function loadSession() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/student/sessions/${sessionId}`);
      setSession(res.session);
      setQuestions(res.questions);
      setRemainingSeconds(res.session.remainingSeconds);
      if (res.session.status !== 'IN_PROGRESS') {
        setTerminatedReason('ALREADY_SUBMITTED');
      }

      // Pre-fill answers from saved state
      const initialAnswers = {};
      res.questions.forEach((q) => {
        if (q.savedAnswer) {
          initialAnswers[q.questionVersionId] = q.savedAnswer;
        }
      });
      setAnswers(initialAnswers);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSession();
  }, [sessionId]);

  // Countdown timer
  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [remainingSeconds]);

  // Strict Fullscreen Enforcement: auto-submit & lock if student exits fullscreen
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS' || terminatedReason) return;

    function onFullscreenChange() {
      const fs = !!document.fullscreenElement;
      setIsFullscreen(fs);
      if (fs) {
        enteredFullscreenRef.current = true;
      } else if (enteredFullscreenRef.current && !terminatingRef.current) {
        terminatingRef.current = true;
        setTerminatedReason('FULLSCREEN_EXIT');
        setSession((prev) => (prev ? { ...prev, status: 'AUTO_SUBMITTED' } : prev));
        api.post(`/student/sessions/${sessionId}/security-event`, {
          eventType: 'FULLSCREEN_EXIT',
          severity: 'WARNING',
          details: { message: 'Student exited fullscreen mode; exam auto-submitted and locked.' },
          clientTs: new Date().toISOString(),
        }).catch(() => {});
      }
    }

    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [session, sessionId, terminatedReason]);

  // Focus & Integrity Monitoring
  useEffect(() => {
    if (!session || !session.monitorFocus || session.status !== 'IN_PROGRESS') return;

    function handleSecurityEvent(eventType, details) {
      setSecurityWarnings((w) => w + 1);
      api.post(`/student/sessions/${sessionId}/security-event`, {
        eventType,
        severity: 'WARNING',
        details,
        clientTs: new Date().toISOString(),
      }).catch(() => {});
    }

    function onVisibilityChange() {
      if (document.hidden) {
        handleSecurityEvent('VISIBILITY_HIDDEN', { message: 'Student switched away from examination tab' });
      }
    }

    function onBlur() {
      handleSecurityEvent('WINDOW_BLUR', { message: 'Window lost focus' });
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [session, sessionId]);

  function triggerPasteBlockedNotice() {
    setPasteWarning(true);
    if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = setTimeout(() => {
      setPasteWarning(false);
    }, 4000);

    if (session && session.status === 'IN_PROGRESS') {
      setSecurityWarnings((w) => w + 1);
      api.post(`/student/sessions/${sessionId}/security-event`, {
        eventType: 'PASTE_ATTEMPT',
        severity: 'WARNING',
        details: { message: 'Student attempted to paste into examination answers' },
        clientTs: new Date().toISOString(),
      }).catch(() => {});
    }
  }

  // Strict Anti-Paste Enforcement in Examination Mode
  useEffect(() => {
    if (!session || session.status !== 'IN_PROGRESS' || terminatedReason) return;

    function onPaste(e) {
      e.preventDefault();
      e.stopPropagation();
      triggerPasteBlockedNotice();
    }

    function onDrop(e) {
      const target = e.target;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) {
        e.preventDefault();
        e.stopPropagation();
        triggerPasteBlockedNotice();
      }
    }

    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V')) {
        const target = e.target;
        if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) {
          e.preventDefault();
          e.stopPropagation();
          triggerPasteBlockedNotice();
        }
      }
    }

    document.addEventListener('paste', onPaste, true);
    document.addEventListener('drop', onDrop, true);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('paste', onPaste, true);
      document.removeEventListener('drop', onDrop, true);
      document.removeEventListener('keydown', onKeyDown, true);
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    };
  }, [session, sessionId, terminatedReason]);

  // Auto-save answer
  async function saveAnswer(qvId, answerPayload) {
    const updated = { ...answers, [qvId]: answerPayload };
    setAnswers(updated);
    setSaveStatus('saving');
    seqRef.current += 1;
    try {
      await api.post(`/student/sessions/${sessionId}/save`, {
        questionVersionId: qvId,
        answer: answerPayload,
        seq: seqRef.current,
      });
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }

  // Answer selection handlers
  function handleSelectOption(qvId, optId, isMulti = false) {
    const current = answers[qvId] || {};
    let newPayload;

    if (isMulti) {
      const selected = Array.isArray(current.selectedOptionIds) ? [...current.selectedOptionIds] : [];
      const idx = selected.indexOf(optId);
      if (idx > -1) {
        selected.splice(idx, 1);
      } else {
        selected.push(optId);
      }
      newPayload = { selectedOptionIds: selected };
    } else {
      newPayload = { selectedOptionId: optId };
    }

    saveAnswer(qvId, newPayload);
  }

  function countWords(str) {
    if (!str) return 0;
    return str.trim().split(/\s+/).filter(Boolean).length;
  }

  function handleTextAnswer(qvId, text) {
    saveAnswer(qvId, { text });
  }

  function handleNumericAnswer(qvId, value) {
    saveAnswer(qvId, { value: parseFloat(value) });
  }

  function handleMatchingAnswer(qvId, leftId, chosenRight) {
    const current = answers[qvId]?.matches || {};
    const updated = { ...current, [leftId]: chosenRight };
    saveAnswer(qvId, { matches: updated });
  }

  function handleOrderChange(qvId, newOrder) {
    saveAnswer(qvId, { order: newOrder });
  }

  function handleBlankAnswer(qvId, blankId, val) {
    const current = answers[qvId]?.blanks || {};
    const updated = { ...current, [blankId]: val };
    saveAnswer(qvId, { blanks: updated });
  }

  function handleCodeAnswer(qvId, code, language) {
    saveAnswer(qvId, { code, language });
  }

  async function handleAutoSubmit() {
    terminatingRef.current = true;
    try {
      await api.post(`/student/sessions/${sessionId}/submit`);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      navigate('/app/results');
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmit() {
    terminatingRef.current = true;
    setSubmitting(true);
    try {
      await api.post(`/student/sessions/${sessionId}/submit`);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      navigate('/app/results');
    } catch (err) {
      terminatingRef.current = false;
      setError(err.message);
      setSubmitting(false);
      setShowSubmitModal(false);
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-ink-soft">{t('common.loading')}</div>;
  }

  if (error && !session) {
    return <div className="mx-auto max-w-lg py-8"><Alert variant="danger">{error}</Alert></div>;
  }

  // Locked / Auto-Submitted screen (cannot do anything else)
  if (terminatedReason || (session && session.status !== 'IN_PROGRESS')) {
    const isViolation = terminatedReason === 'FULLSCREEN_EXIT';
    return (
      <div className="relative min-h-screen flex items-center justify-center py-16 px-4 bg-gradient-to-br from-slate-100 via-indigo-50/30 to-slate-200/60">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/3 h-96 w-96 rounded-full bg-pen/10 blur-[120px]" />
        </div>
        <div className={`relative max-w-lg w-full rounded-2xl border backdrop-blur-2xl p-8 sm:p-10 text-center shadow-glass-lg ${isViolation ? 'border-red-300/80 bg-white/90 shadow-red-500/10' : 'border-white/80 bg-white/85 shadow-slate-900/5'}`}>
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl shadow-inner ${isViolation ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
            {isViolation ? <ShieldAlert size={32} /> : <Lock size={32} />}
          </div>
          <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900 font-serif">
            {isViolation ? 'Examination Auto-Submitted & Locked' : 'Examination Session Closed'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {isViolation
              ? 'You exited fullscreen mode during the examination. Your current answers have been automatically submitted, your session is permanently locked, and this violation has been reported to your teacher.'
              : 'This examination session has already been submitted and is locked. You can no longer view or modify answers.'}
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
                navigate('/app/exams/take');
              }}
              className="btn-primary text-xs py-2.5 px-6 font-semibold shadow-md shadow-mark/25"
            >
              Return to My Examinations
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Fullscreen Gate before viewing/answering exam paper
  if (!isFullscreen) {
    return (
      <div className="relative min-h-screen flex items-center justify-center py-16 px-4 bg-gradient-to-br from-slate-100 via-indigo-50/40 to-slate-200/50">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full bg-mark/15 blur-[140px]" />
          <div className="absolute -bottom-32 -right-32 h-[500px] w-[500px] rounded-full bg-indigo-400/15 blur-[140px]" />
        </div>
        <div className="relative max-w-lg w-full rounded-2xl border border-white/80 bg-white/85 backdrop-blur-2xl p-8 sm:p-10 text-center shadow-glass-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-mark-tint/80 border border-mark/20 text-mark shadow-sm shadow-mark/20">
            <Maximize2 size={30} />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 font-serif">
            {session?.examTitle || 'Examination Fullscreen Mode'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            This examination must be completed in <strong>fullscreen proctoring mode</strong>.
          </p>
          <div className="mt-5 rounded-xl border border-amber-300/70 bg-amber-50/70 backdrop-blur-sm p-4 text-left text-xs leading-relaxed text-amber-900 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-amber-950 mb-1">
              <ShieldAlert size={15} className="text-amber-700 shrink-0" />
              <span>Strict Anti-Cheating Protocol</span>
            </div>
            Once you enter fullscreen mode, exiting or switching tabs (e.g. pressing <kbd className="rounded border border-amber-400/80 bg-white/90 px-1.5 py-0.5 font-mono text-[10px] shadow-2xs">Esc</kbd> or leaving fullscreen) will <strong>immediately auto-submit your exam</strong>, lock your session, and report an integrity violation to your professor.
          </div>
          <div className="mt-7">
            <button
              type="button"
              onClick={enterFullscreen}
              className="btn-primary w-full justify-center py-3.5 text-sm font-semibold shadow-lg shadow-mark/25 glass-sheen"
            >
              <Maximize2 size={17} /> Enter Fullscreen &amp; Begin Exam
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const totalPoints = questions.reduce((sum, q) => sum + (parseFloat(q.points) || 0), 0);
  const candidateName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.name || 'Student Candidate';

  const TYPE_LABELS = {
    MCQ_SINGLE: 'Single Choice (MCQ)',
    MCQ_MULTI: 'Multiple Choice',
    TRUE_FALSE: 'True / False',
    SHORT_TEXT: 'Short Answer',
    LONG_TEXT: 'Long Answer',
    ESSAY: 'Essay',
    NUMERIC: 'Numeric',
    MATCHING: 'Matching',
    ORDERING: 'Ordering',
    FILL_BLANK: 'Fill in the Blank',
    CODE: 'Code',
  };

  // Format timer
  const minutes = Math.floor((remainingSeconds || 0) / 60);
  const seconds = (remainingSeconds || 0) % 60;
  const timerWarning = (remainingSeconds || 0) < 300; // < 5 mins
  const timerCritical = (remainingSeconds || 0) < 60; // < 1 min

  // Helper to jump to exercise on paper
  function jumpToExercise(idx) {
    setActiveExerciseIdx(idx);
    const el = document.getElementById(`student-exercise-${idx + 1}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // Helper to render individual student exercise item
  function renderStudentExercise(q, idx) {
    const isAnswered = !!answers[q.questionVersionId];
    const romanNumeral = toRoman(idx + 1);

    return (
      <div
        key={q.questionVersionId || idx}
        id={`student-exercise-${idx + 1}`}
        className="group relative py-4 first:pt-2 border-b border-parchment-border/80 last:border-b-0"
      >
        {/* Exercise Header on Paper */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-serif text-sm sm:text-base font-bold text-oxford">
              Exercise {romanNumeral}{q.title ? ` — ${q.title}` : ''}
            </span>
            <span className="academic-pill text-[10px]">
              {TYPE_LABELS[q.typeCode] || q.typeCode}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAnswered && (
              <span className="flex items-center gap-1 font-cinzel text-[11px] font-bold text-ok" title="Exercise completed">
                <CheckCircle2 size={13} />
                <span className="hidden sm:inline">Answered</span>
              </span>
            )}
            <span className="font-mono text-xs font-bold text-ink-soft">
              [ {q.points} {q.points === 1 ? 'pt' : 'pts'} ]
            </span>
          </div>
        </div>

        {/* Question Text / Prompt */}
        <div className="mt-2 text-xs sm:text-[13.5px] leading-relaxed font-serif text-ink whitespace-pre-wrap">
          {q.bodyMd}
        </div>

        {/* Word-style Figure & Media Attachments in Exam Paper */}
        {q.attachments && q.attachments.length > 0 && (
          <div className="mt-3 space-y-3">
            {q.attachments.map((att, aIdx) => {
              const mime = att.mime_type || att.mimeType || '';
              const isImage = !mime || mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(att.filename || '');
              const isAudio = mime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a)$/i.test(att.filename || '');
              const isVideo = mime.startsWith('video/') || /\.(mp4|webm|ogv|mov)$/i.test(att.filename || '');
              const mediaSrc = resolveMediaUrl(att);
              const b64Src = att.dataBase64
                ? (att.dataBase64.startsWith('data:') ? att.dataBase64 : `data:${mime || 'image/jpeg'};base64,${att.dataBase64}`)
                : '';
              const displayWidth = att.displayWidth || '100%';
              const displayAlign = att.displayAlign || 'center';
              const justifyClass = displayAlign === 'left' ? 'justify-start' : displayAlign === 'right' ? 'justify-end' : 'justify-center';

              return (
                <div key={att.id || aIdx} className={`flex ${justifyClass} my-3`}>
                  {isImage && (
                    <div
                      style={{ width: displayWidth, maxWidth: '100%' }}
                      className="group/fig relative flex flex-col items-center"
                    >
                      <div className="relative overflow-hidden rounded-xs border-2 border-parchment-border bg-white p-2 shadow-academic transition-shadow hover:shadow-md">
                        <img
                          src={mediaSrc}
                          alt={att.caption || att.filename}
                          onClick={() => setZoomImage({ src: mediaSrc, caption: att.caption || att.filename })}
                          onError={(e) => {
                            if (b64Src && e.target.src !== b64Src) {
                              e.target.src = b64Src;
                            } else if (att.id && !e.target.src.includes('onrender.com')) {
                              e.target.src = `https://exam-platform-sagh.onrender.com/api/v1/uploads/${att.id}`;
                            }
                          }}
                          className="max-h-[380px] w-full cursor-zoom-in rounded-xs object-contain bg-parchment-light"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomImage({ src: mediaSrc, caption: att.caption || att.filename })}
                          className="absolute bottom-3 right-3 flex items-center gap-1 rounded bg-oxford/85 px-2 py-1 text-[10px] font-serif font-medium text-parchment opacity-0 backdrop-blur-xs transition-opacity group-hover/fig:opacity-100 hover:bg-oxford"
                          title="Click to view full size plate"
                        >
                          <ZoomIn size={12} className="text-gold" />
                          <span>Enlarge Plate</span>
                        </button>
                      </div>
                      {/* Word-style Figure Caption */}
                      <div className="mt-2 text-center font-serif text-xs italic text-ink-soft">
                        <span className="font-semibold text-oxford not-italic font-cinzel text-[11px] tracking-wide">
                          Figure {aIdx + 1}
                        </span>
                        {att.caption ? ` — ${att.caption}` : att.filename ? ` — ${att.filename}` : ''}
                      </div>
                    </div>
                  )}

                  {isAudio && (
                    <div className="w-full max-w-md rounded-sm border border-parchment-border bg-parchment-light p-3 shadow-xs">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-serif font-semibold text-oxford truncate">
                        <Music size={14} className="text-gold-dark shrink-0" />
                        <span className="truncate">{att.caption || att.filename}</span>
                      </div>
                      <audio controls src={mediaSrc} className="w-full" />
                    </div>
                  )}

                  {isVideo && (
                    <div className="w-full max-w-lg rounded-sm border border-parchment-border bg-parchment-light p-2 shadow-xs">
                      <video controls src={mediaSrc} className="w-full rounded-xs max-h-[320px] bg-black" />
                      {(att.caption || att.filename) && (
                        <div className="mt-1 text-center font-serif text-xs italic text-ink-soft">
                          {att.caption || att.filename}
                        </div>
                      )}
                    </div>
                  )}

                  {!isImage && !isAudio && !isVideo && (
                    <a
                      href={mediaSrc}
                      download={att.filename}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 rounded-sm border border-parchment-border bg-parchment-light px-3 py-2 text-xs font-serif font-medium text-oxford hover:underline shadow-xs"
                    >
                      <Paperclip size={14} />
                      <span className="truncate">{att.filename}</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Question Answering Area on Paper */}
        <div className="mt-3.5">
          {/* MCQ / True-False: Interactive Frosted Choice Cards */}
          {(q.typeCode === 'MCQ_SINGLE' || q.typeCode === 'MCQ_MULTI' || q.typeCode === 'TRUE_FALSE') ? (
            <div className="space-y-2 mt-2">
              {(q.options || []).map((opt, oIdx) => {
                const isMulti = q.typeCode === 'MCQ_MULTI';
                const ans = answers[q.questionVersionId];
                const isSelected = isMulti
                  ? Array.isArray(ans?.selectedOptionIds) && ans.selectedOptionIds.includes(opt.id)
                  : ans?.selectedOptionId === opt.id;

                const letter = String.fromCharCode(65 + oIdx);

                return (
                  <div
                    key={opt.id || oIdx}
                    onClick={() => handleSelectOption(q.questionVersionId, opt.id, isMulti)}
                    className={`group/opt relative flex cursor-pointer items-center gap-3.5 rounded-sm border p-3 text-xs transition-all duration-150 select-none ${
                      isSelected
                        ? 'border-oxford bg-parchment-light shadow-xs text-ink ring-1 ring-oxford'
                        : 'border-parchment-border/90 bg-white hover:bg-parchment-light/80 hover:border-oxford/40 text-ink-soft'
                    }`}
                  >
                    <span
                      className={`option-seal ${
                        isSelected
                          ? 'option-seal-selected'
                          : 'group-hover/opt:border-oxford/40 group-hover/opt:text-oxford'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="flex-1 font-serif text-[13px] leading-relaxed font-normal text-ink">{opt.body_md || opt.bodyMd}</span>
                    {isSelected ? (
                      <span className="flex items-center gap-1 rounded-sm bg-oxford/10 px-2 py-0.5 font-cinzel text-[10px] font-bold text-oxford tracking-wider shrink-0 border border-oxford/20">
                        <CheckCircle2 size={11} className="text-oxford" /> SELECTED
                      </span>
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-parchment-border group-hover/opt:border-oxford/30 shrink-0 transition-colors" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : q.typeCode === 'NUMERIC' ? (
            <div className="flex items-center gap-2 p-2.5 rounded border border-slate-200 bg-slate-50/70">
              <label className="text-xs font-semibold text-slate-700">Answer Value:</label>
              <input
                type="number"
                step="any"
                value={answers[q.questionVersionId]?.value ?? ''}
                onChange={(e) => handleNumericAnswer(q.questionVersionId, e.target.value)}
                onPaste={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  triggerPasteBlockedNotice();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  triggerPasteBlockedNotice();
                }}
                placeholder="Enter numerical answer..."
                className="input w-44 py-1 text-xs font-mono font-bold bg-white"
              />
            </div>
          ) : q.typeCode === 'MATCHING' ? (
            <div className="space-y-2 p-2.5 rounded border border-slate-200 bg-slate-50/60">
              <p className="text-[11px] font-medium text-slate-500 italic">Pair each prompt on the left with its match on the right:</p>
              <div className="space-y-1.5">
                {(q.config?.leftItems || []).map((leftItem, lIdx) => {
                  const currentMatch = answers[q.questionVersionId]?.matches?.[leftItem.id] || '';
                  return (
                    <div
                      key={leftItem.id || lIdx}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded border border-slate-200 bg-white p-2"
                    >
                      <span className="text-xs font-medium text-slate-800 flex-1">{leftItem.text}</span>
                      <div className="flex items-center gap-1.5 sm:w-1/2">
                        <span className="text-slate-400 font-bold text-xs">⇄</span>
                        <select
                          value={currentMatch}
                          onChange={(e) => handleMatchingAnswer(q.questionVersionId, leftItem.id, e.target.value)}
                          className="input py-1 text-xs bg-slate-50 flex-1 font-medium"
                        >
                          <option value="">-- Choose match --</option>
                          {(q.config?.rightItems || []).map((r, rIdx) => (
                            <option key={r.id || rIdx} value={r.text}>
                              {r.text}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : q.typeCode === 'ORDERING' ? (
            <div className="space-y-2 p-2.5 rounded border border-slate-200 bg-slate-50/60">
              <p className="text-[11px] font-medium text-slate-500 italic">Arrange items in the correct sequential order:</p>
              {(() => {
                const currentOrder = answers[q.questionVersionId]?.order || q.config?.items || [];
                return (
                  <div className="space-y-1.5">
                    {currentOrder.map((item, oIdx) => (
                      <div
                        key={oIdx}
                        className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white p-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[10px] font-bold text-slate-700">
                            {oIdx + 1}
                          </span>
                          <span className="text-xs font-medium text-slate-800">{item}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={oIdx === 0}
                            onClick={() => {
                              const next = [...currentOrder];
                              [next[oIdx - 1], next[oIdx]] = [next[oIdx], next[oIdx - 1]];
                              handleOrderChange(q.questionVersionId, next);
                            }}
                            className="rounded border border-slate-200 p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            title="Move Up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={oIdx === currentOrder.length - 1}
                            onClick={() => {
                              const next = [...currentOrder];
                              [next[oIdx + 1], next[oIdx]] = [next[oIdx], next[oIdx + 1]];
                              handleOrderChange(q.questionVersionId, next);
                            }}
                            className="rounded border border-slate-200 p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                            title="Move Down"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : q.typeCode === 'FILL_BLANK' ? (
            <div className="space-y-2 p-2.5 rounded border border-slate-200 bg-slate-50/60">
              <p className="text-[11px] font-medium text-slate-500 italic">Fill in your answer for each blank:</p>
              <div className="space-y-1.5">
                {(q.config?.blanks && q.config.blanks.length > 0
                  ? q.config.blanks
                  : [{ id: '1', placeholder: 'Blank 1' }]
                ).map((b, bIdx) => {
                  const currentVal = answers[q.questionVersionId]?.blanks?.[b.id] ?? '';
                  return (
                    <div key={b.id || bIdx} className="flex items-center gap-2 rounded border border-slate-200 bg-white p-2">
                      <span className="text-[11px] font-semibold text-slate-600 w-20">Blank {b.id || bIdx + 1}:</span>
                      <input
                        type="text"
                        value={currentVal}
                        onChange={(e) => handleBlankAnswer(q.questionVersionId, b.id, e.target.value)}
                        onPaste={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          triggerPasteBlockedNotice();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          triggerPasteBlockedNotice();
                        }}
                        placeholder={`Type answer for ${b.placeholder || `blank ${bIdx + 1}`}...`}
                        className="input flex-1 bg-slate-50 py-1 text-xs"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : q.typeCode === 'CODE' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 italic">
                <span>Write your implementation directly in the code window below:</span>
                <span>Language: <strong>{q.config?.language || 'python'}</strong></span>
              </div>
              <CodeMorph
                language={q.config?.language || 'python'}
                editable={true}
                preventPaste={true}
                disableCopy={true}
                onPasteBlocked={triggerPasteBlockedNotice}
                snippets={[
                  {
                    name: 'My Solution',
                    code: answers[q.questionVersionId]?.code ?? (q.config?.starterCode || ''),
                    language: q.config?.language || 'python',
                  },
                  ...(q.config?.starterCode ? [{
                    name: 'Starter Template',
                    code: q.config.starterCode,
                    language: q.config?.language || 'python',
                  }] : [])
                ]}
                onChange={(newCode) => handleCodeAnswer(q.questionVersionId, newCode, q.config?.language || 'python')}
                onReset={q.config?.starterCode ? () => handleCodeAnswer(q.questionVersionId, q.config.starterCode, q.config?.language || 'python') : undefined}
                className="min-h-[12rem]"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="italic font-medium">Candidate Written Response:</span>
                {(() => {
                  const text = answers[q.questionVersionId]?.text || '';
                  const words = countWords(text);
                  const minWords = q.config?.minWords;
                  const maxWords = q.config?.maxWords || q.config?.wordLimit;

                  return (
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                      <span className={maxWords && words > maxWords ? 'font-bold text-pen' : 'text-slate-600'}>
                        Words: {words} {maxWords ? `/ ${maxWords} max` : ''}
                      </span>
                      {maxWords && words > maxWords && (
                        <span className="rounded bg-pen-tint px-1 py-0.2 text-[9.5px] font-bold text-pen">
                          Limit exceeded!
                        </span>
                      )}
                      {minWords && words < minWords && (
                        <span className="text-amber-600 text-[9.5px]">
                          (Min: {minWords})
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
              <textarea
                rows={q.typeCode === 'ESSAY' ? 8 : 4}
                value={answers[q.questionVersionId]?.text ?? ''}
                onChange={(e) => handleTextAnswer(q.questionVersionId, e.target.value)}
                onPaste={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  triggerPasteBlockedNotice();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  triggerPasteBlockedNotice();
                }}
                placeholder={q.typeCode === 'ESSAY' ? 'Write your structured essay response here...' : 'Write your answer or explanation here...'}
                className="w-full rounded border border-slate-300 bg-slate-50/50 p-2 text-xs leading-relaxed text-slate-800 focus:bg-white focus:border-mark focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // Academic Header Banner for Student Paper (Oxford Tripos Journal layout)
  function renderStudentAcademicHeader() {
    return (
      <div className="text-center pb-4">
        {/* University / Faculty Seal Emblem */}
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="h-px w-16 bg-gold/50" />
          <div className="oxford-seal">
            <BookOpen size={18} className="text-oxford" />
          </div>
          <div className="h-px w-16 bg-gold/50" />
        </div>

        <div className="font-cinzel text-xs font-bold uppercase tracking-[0.2em] text-oxford">
          FACULTY OF SCIENCES &amp; HUMANITIES
        </div>
        <div className="mt-0.5 text-[11px] font-serif uppercase tracking-widest text-ink-soft">
          Department of {session?.departmentName || 'Academic Studies'}
        </div>

        {(session?.courseCode || session?.courseName) && (
          <div className="mt-1 flex items-center justify-center gap-2 font-serif text-xs">
            <span className="font-cinzel text-[10.5px] uppercase text-ink-faint">COURSE:</span>
            <span className="font-bold text-ink">
              {[session?.courseCode, session?.courseName].filter(Boolean).join(' — ')}
            </span>
          </div>
        )}

        <h1 className="mt-2 text-2xl sm:text-3xl font-serif font-black uppercase tracking-tight text-oxford">
          {session?.examTitle || 'Official Tripos Examination'}
        </h1>

        {/* Oxford Double Rule */}
        <div className="oxford-rule" />

        {/* Candidate & Examination Meta Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 font-serif text-xs text-ink-soft">
          <div className="academic-pill">
            <Clock size={12} className="text-oxford" />
            <span>Time Allowed: <strong className="text-oxford">{session?.durationMinutes || 60} min</strong></span>
          </div>
          <div className="academic-pill">
            <Award size={12} className="text-oxford" />
            <span>Total Marks: <strong className="text-oxford">{totalPoints} pts</strong></span>
          </div>
          {session?.passingScore != null && (
            <div className="academic-pill">
              <span>Pass Grade: <strong className="text-oxford">{session.passingScore} pts</strong></span>
            </div>
          )}
          <div className="academic-pill border-oxford/30 bg-oxford/5 text-oxford font-semibold">
            <span>Candidate: <strong>{candidateName}</strong></span>
          </div>
        </div>
      </div>
    );
  }

  // Instructions to Candidates
  function renderStudentInstructions() {
    return (
      <div className="my-5 rounded-xs border border-parchment-border bg-parchment-light/80 p-4 font-serif text-xs leading-relaxed text-ink shadow-xs">
        <div className="flex items-center gap-2 font-cinzel text-xs font-bold uppercase tracking-wider text-oxford">
          <BookOpen size={14} className="text-gold-dark" />
          <span>Instructions to Candidates</span>
        </div>
        <p className="mt-1.5 italic text-ink-soft leading-relaxed">
          {session?.descriptionMd || 'Read each question carefully and provide your answer directly on this paper. Answers are saved automatically in real-time. Ensure you review all responses before final submission.'}
        </p>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] font-medium text-crimson border-t border-parchment-border pt-2">
          <ShieldAlert size={14} className="shrink-0 text-crimson" />
          <span>Proctorial Regulation: Pasting content into answer fields is strictly prohibited. All responses must be entered manually by the candidate.</span>
        </div>
      </div>
    );
  }

  // End of Examination & Submission Card
  function renderEndAndSubmitCard() {
    return (
      <div className="mt-8 pt-6">
        <div className="oxford-rule" />
        <div className="text-center font-cinzel text-xs font-bold uppercase tracking-[0.25em] text-ink-faint">
          — END OF EXAMINATION PAPER —
        </div>

        <div className="mt-5 rounded-xs border border-parchment-border bg-parchment-light p-6 text-center shadow-xs">
          <p className="font-serif text-xs text-ink-soft">
            You have answered <strong className="text-oxford font-bold">{answeredCount}</strong> of <strong className="text-oxford font-bold">{questions.length}</strong> exercises.
          </p>

          {answeredCount < questions.length ? (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-sm bg-amber-50 border border-amber-200/80 px-3 py-1 font-serif text-[11px] text-amber-900">
              <AlertTriangle size={13} className="text-amber-700" />
              <span>You still have {questions.length - answeredCount} unanswered exercise(s). Click any exercise in the top lectern bar to review.</span>
            </div>
          ) : (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-sm bg-emerald-50 border border-emerald-200 px-3 py-1 font-serif text-[11px] text-emerald-900 font-semibold">
              <CheckCircle2 size={13} className="text-emerald-700" />
              <span>All exercises have been answered and synchronized.</span>
            </div>
          )}

          <div className="mt-5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowSubmitModal(true)}
              className="btn-primary py-2.5 px-7 font-cinzel text-xs font-bold uppercase tracking-wider shadow-xs"
            >
              <Send size={14} className="text-gold" /> Submit Completed Paper
            </button>
          </div>
        </div>
      </div>
    );
  }

  const splitIdx = Math.max(1, Math.ceil(questions.length / 2));
  const sheet1Questions = questions.slice(0, splitIdx);
  const sheet2Questions = questions.slice(splitIdx);
  const progressPct = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-paper pb-20 selection:bg-gold-tint selection:text-oxford font-sans">
      {/* Floating Anti-Paste Prohibited Warning Alert */}
      {pasteWarning && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xs border-2 border-crimson bg-crimson-tint px-5 py-3 text-xs sm:text-sm font-bold text-crimson shadow-2xl animate-bounce">
          <ShieldAlert size={20} className="shrink-0 text-crimson" />
          <span>Proctorial Regulation: Pasting is strictly prohibited during the examination. Please type your answers manually.</span>
        </div>
      )}

      {/* =========================================================================
          STICKY TOP LECTERN COCKPIT (Warm parchment surface with Oxford Navy trim)
         ========================================================================= */}
      <div className="lectern-dock transition-all">
        {/* Dynamic Exam Progress Bar in Oxford Navy & Antique Gold */}
        <div className="h-1 w-full bg-parchment-border overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-oxford via-gold to-ok transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mx-auto max-w-[1550px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Exam title & Cloud Sync Status */}
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif font-bold text-oxford text-sm sm:text-base">
                  {session?.examTitle}
                </span>
                <span className="hidden sm:inline font-serif text-xs text-ink-soft">
                  • {candidateName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] mt-0.5 font-serif">
                <span className={saveStatus === 'saving' ? 'inline-flex items-center gap-1.5 text-amber-700 font-medium' : 'inline-flex items-center gap-1.5 text-ok font-medium'}>
                  <span className={`h-1.5 w-1.5 rounded-full ${saveStatus === 'saving' ? 'bg-amber-600 animate-ping' : 'bg-emerald-600'}`} />
                  {saveStatus === 'saving' ? 'Saving answers…' : 'Synced & Protected'}
                </span>
                <span className="text-parchment-border">•</span>
                <span className="text-ink-soft font-mono">
                  {answeredCount}/{questions.length} answered ({progressPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Center: Live Timer in Proctorial Clock Styling */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-xs px-3.5 py-1.5 font-mono text-sm font-bold shadow-xs transition-all ${
                timerCritical
                  ? 'bg-crimson text-white animate-pulse'
                  : timerWarning
                  ? 'bg-amber-100 text-amber-900 border border-amber-300 font-bold'
                  : 'bg-oxford text-gold border border-oxford-dark'
              }`}
            >
              <Clock size={15} className={timerCritical ? 'text-white animate-spin' : timerWarning ? 'text-amber-700' : 'text-gold'} />
              <span>
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
            </div>

            {securityWarnings > 0 && (
              <span className="flex items-center gap-1 rounded-xs bg-crimson-tint border border-crimson/30 px-2.5 py-1 text-xs font-bold text-crimson shadow-2xs font-mono">
                <ShieldAlert size={13} className="text-crimson" /> {securityWarnings}
              </span>
            )}
          </div>

          {/* Right: View Mode Toggle & Submit Button */}
          <div className="flex items-center gap-2.5">
            {/* View Mode Toggle */}
            <div className="flex items-center rounded-xs border border-parchment-border bg-parchment p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setPaperViewMode('single')}
                className={`flex items-center gap-1 rounded-xs px-2.5 py-1 font-serif text-xs font-medium transition-all ${
                  paperViewMode === 'single'
                    ? 'bg-white shadow-xs text-oxford font-bold border border-parchment-border'
                    : 'text-ink-soft hover:text-ink'
                }`}
                title="Continuous Paper Sheet"
              >
                <FileText size={13} />
                <span className="hidden sm:inline">1 Paper</span>
              </button>
              <button
                type="button"
                onClick={() => setPaperViewMode('double')}
                className={`flex items-center gap-1 rounded-xs px-2.5 py-1 font-serif text-xs font-medium transition-all ${
                  paperViewMode === 'double'
                    ? 'bg-white shadow-xs text-oxford font-bold border border-parchment-border'
                    : 'text-ink-soft hover:text-ink'
                }`}
                title="Two Papers Side-by-Side"
              >
                <BookOpen size={13} />
                <span className="hidden sm:inline">2 Papers</span>
              </button>
            </div>

            <button
              onClick={() => setShowSubmitModal(true)}
              className="btn-primary text-xs py-1.5 px-3.5 font-cinzel font-bold shadow-xs"
            >
              <Send size={13} className="text-gold" /> Submit Paper
            </button>
          </div>
        </div>

        {/* Quick Exercise Jump Dock (Roman Numerals) */}
        <div className="mx-auto max-w-[1550px] px-4 pb-2 pt-1 border-t border-parchment-border/70 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0 text-xs font-cinzel font-bold text-oxford uppercase tracking-wider">
            <span>Exercises:</span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {questions.map((q, idx) => {
              const isAnswered = !!answers[q.questionVersionId];
              const isCurrent = idx === activeExerciseIdx;
              const roman = toRoman(idx + 1);

              return (
                <button
                  key={q.questionVersionId}
                  onClick={() => jumpToExercise(idx)}
                  className={`flex h-7 min-w-7 px-2 items-center justify-center rounded-xs font-serif text-xs font-medium transition-all duration-150 active:scale-95 ${
                    isCurrent
                      ? 'bg-oxford text-gold font-bold shadow-xs ring-1 ring-gold scale-105'
                      : isAnswered
                      ? 'bg-emerald-50 text-emerald-900 font-bold border border-emerald-300 hover:bg-emerald-100'
                      : 'bg-white text-ink-soft hover:bg-parchment-light border border-parchment-border hover:border-oxford/40 shadow-2xs'
                  }`}
                  title={`Exercise ${roman}: ${isAnswered ? 'Answered ✓' : 'Pending'}`}
                >
                  {roman}
                  {isAnswered && <span className="ms-0.5 text-[9px] text-emerald-700">✓</span>}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-ink-soft shrink-0 font-serif hidden md:block">
            {answeredCount} of {questions.length} completed
          </div>
        </div>
      </div>

      {/* =========================================================================
          MAIN EXAMINATION PAPER DISPLAY (Academic Sheet Parchment)
         ========================================================================= */}
      <div className="mt-6">
        {/* TWO PAPERS VIEW */}
        {paperViewMode === 'double' && (
          <div className="mx-auto max-w-[1550px] px-3 sm:px-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* SHEET 1 */}
              <div className="academic-sheet p-6 sm:p-9">
                {renderStudentAcademicHeader()}
                {renderStudentInstructions()}

                <div>
                  {sheet1Questions.map((q, subIdx) => renderStudentExercise(q, subIdx))}
                </div>

                <div className="mt-8 border-t border-parchment-border pt-3 flex items-center justify-between text-[11px] text-ink-faint font-serif italic">
                  <span>Page 1 of 2</span>
                  <span>(Turn Over — Continued on Sheet 2 →)</span>
                </div>
              </div>

              {/* SHEET 2 */}
              <div className="academic-sheet p-6 sm:p-9">
                {/* Sheet 2 Continuation Header */}
                <div className="border-b border-oxford pb-3 text-center">
                  <div className="font-cinzel text-[10px] font-bold uppercase tracking-widest text-oxford">
                    Department of Academic Studies
                  </div>
                  <div className="mt-0.5 text-lg font-serif font-bold uppercase tracking-tight text-oxford">
                    {session?.examTitle || 'Examination'} — Continuation Sheet
                  </div>
                  <div className="mt-1 font-serif text-[11px] text-ink-soft flex items-center justify-center gap-3">
                    <span>Candidate: <strong>{candidateName}</strong></span>
                    <span>•</span>
                    <span>Page 2 of 2</span>
                  </div>
                </div>

                <div>
                  {sheet2Questions.map((q, subIdx) => renderStudentExercise(q, splitIdx + subIdx))}
                </div>

                {renderEndAndSubmitCard()}

                <div className="mt-8 border-t border-parchment-border pt-3 flex items-center justify-between text-[11px] text-ink-faint font-serif italic">
                  <span>Page 2 of 2</span>
                  <span>End of Paper</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SINGLE CONTINUOUS PAPER VIEW */}
        {paperViewMode === 'single' && (
          <div className="mx-auto max-w-4xl px-3 sm:px-6">
            <div className="academic-sheet p-6 sm:p-9">
              {renderStudentAcademicHeader()}
              {renderStudentInstructions()}

              <div>
                {questions.map((q, idx) => renderStudentExercise(q, idx))}
              </div>

              {renderEndAndSubmitCard()}

              <div className="mt-8 border-t border-parchment-border pt-3 flex items-center justify-between text-[11px] text-ink-faint font-serif italic">
                <span>Academic Examination Paper</span>
                <span>Total Exercises: {questions.length}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Submit Confirmation Modal (Glassmorphic) */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl border border-white/80 bg-white/95 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mark-tint/80 text-mark mb-4 border border-mark/20 shadow-xs">
              <Send size={22} />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-ink font-serif">Submit Examination Paper?</h2>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              You have completed <strong className="font-bold text-ink">{answeredCount}</strong> of <strong className="font-bold text-ink">{questions.length}</strong> exercises ({progressPct}%).
            </p>

            {answeredCount < questions.length && (
              <div className="mt-3.5 flex items-center gap-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 p-3 text-xs text-amber-900">
                <AlertTriangle size={16} className="shrink-0 text-amber-700" />
                <span>Attention: You still have <strong>{questions.length - answeredCount} unanswered</strong> exercise(s)!</span>
              </div>
            )}

            <p className="mt-3 text-[11px] text-ink-faint italic">
              Once submitted, your answers will be permanently finalized and locked for grading.
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitModal(false)}
                className="btn-quiet text-xs py-2 px-4 rounded-xl"
              >
                Continue Answering
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="btn-primary text-xs py-2 px-5 font-semibold rounded-xl shadow-md shadow-mark/20 glass-sheen"
              >
                {submitting ? t('common.loading') : 'Yes, Submit Examination'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox / Fullscreen Image Zoom Modal */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="relative max-h-[92vh] max-w-[94vw] flex flex-col items-center bg-slate-900/95 rounded-2xl p-4 shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-white shadow-lg hover:bg-slate-700 transition-colors border border-white/20"
              title="Close"
            >
              <X size={16} />
            </button>
            <img
              src={zoomImage.src}
              alt={zoomImage.caption}
              className="max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl"
            />
            {zoomImage.caption && (
              <div className="mt-3 text-center text-xs font-medium text-slate-300">
                {zoomImage.caption}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
