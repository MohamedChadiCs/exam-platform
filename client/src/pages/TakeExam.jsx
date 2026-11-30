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
      <div className="relative min-h-screen flex items-center justify-center py-16 px-4 bg-surface">
        <div className={`relative max-w-lg w-full overflow-hidden rounded-3xl border bg-white p-8 sm:p-10 text-center shadow-google-lg ${isViolation ? 'border-gred/30' : 'border-line'}`}>
          <div className="google-quad-bar -mx-8 sm:-mx-10 -mt-8 sm:-mt-10 mb-8" />
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${isViolation ? 'bg-gred-tint text-gred' : 'bg-surface-alt text-ink-soft'}`}>
            {isViolation ? <ShieldAlert size={32} /> : <Lock size={32} />}
          </div>
          <h1 className="mt-5 text-xl font-semibold tracking-tight text-ink">
            {isViolation ? 'Assessment Auto-Submitted & Locked' : 'Assessment Session Closed'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            {isViolation
              ? 'You exited fullscreen mode during the assessment. Your current answers have been automatically submitted, your session is permanently locked, and this violation has been reported to your instructor.'
              : 'This assessment session has already been submitted and is locked. You can no longer view or modify answers.'}
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
                navigate('/app/exams/take');
              }}
              className="btn-primary rounded-full text-sm py-2.5 px-6 font-medium shadow-google-sm"
            >
              Return to My Assessments
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Fullscreen Gate before viewing/answering exam paper
  if (!isFullscreen) {
    return (
      <div className="relative min-h-screen flex items-center justify-center py-16 px-4 bg-surface">
        <div className="relative max-w-lg w-full overflow-hidden rounded-3xl border border-line bg-white p-8 sm:p-10 text-center shadow-google-lg">
          <div className="google-quad-bar -mx-8 sm:-mx-10 -mt-8 sm:-mt-10 mb-8" />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gblue-tint text-gblue">
            <Maximize2 size={30} />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-ink">
            {session?.examTitle || 'Assessment Fullscreen Mode'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">
            This assessment must be completed in <strong className="text-ink">fullscreen proctoring mode</strong>.
          </p>
          <div className="mt-5 rounded-2xl border border-gyellow/30 bg-gyellow-tint/70 p-4 text-left text-xs leading-relaxed text-ink">
            <div className="flex items-center gap-2 font-semibold text-ink mb-1">
              <ShieldAlert size={15} className="text-gyellow-dark shrink-0" />
              <span>Proctoring Protocol</span>
            </div>
            Once you enter fullscreen mode, exiting or switching tabs (e.g. pressing <kbd className="rounded border border-line bg-white px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> or leaving fullscreen) will <strong>immediately auto-submit your assessment</strong>, lock your session, and report an integrity violation to your instructor.
          </div>
          <div className="mt-7">
            <button
              type="button"
              onClick={enterFullscreen}
              className="btn-primary w-full justify-center rounded-full py-3.5 text-sm font-medium shadow-google-sm"
            >
              <Maximize2 size={17} /> Enter Fullscreen &amp; Begin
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

    return (
      <div
        key={q.questionVersionId || idx}
        id={`student-exercise-${idx + 1}`}
        className="group relative py-5 border-b border-line/70 last:border-b-0"
      >
        {/* Exercise Header on Paper */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-sans text-sm sm:text-base font-bold text-ink">
              Question {idx + 1}{q.title ? ` — ${q.title}` : ''}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
              {TYPE_LABELS[q.typeCode] || q.typeCode}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isAnswered && (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-ggreen" title="Question completed">
                <CheckCircle2 size={14} />
                <span className="hidden sm:inline">Answered</span>
              </span>
            )}
            <span className="rounded-full bg-gblue-tint px-2.5 py-0.5 text-xs font-bold text-gblue font-mono">
              {q.points} {q.points === 1 ? 'pt' : 'pts'}
            </span>
          </div>
        </div>

        {/* Question Text / Prompt */}
        <div className="mt-2 text-xs sm:text-[14px] leading-relaxed font-sans text-ink whitespace-pre-wrap">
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
                      <div className="relative overflow-hidden rounded-xl border border-line bg-white p-2 shadow-google-sm transition-shadow hover:shadow-google">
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
                          className="max-h-[380px] w-full cursor-zoom-in rounded-lg object-contain bg-surface"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomImage({ src: mediaSrc, caption: att.caption || att.filename })}
                          className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-ink/80 px-3 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-xs transition-opacity group-hover/fig:opacity-100 hover:bg-ink"
                          title="Click to view full size"
                        >
                          <ZoomIn size={12} />
                          <span>Enlarge</span>
                        </button>
                      </div>
                      {/* Figure Caption */}
                      <div className="mt-2 text-center text-xs text-ink-soft">
                        <span className="font-semibold text-gblue text-[11px] tracking-wide">
                          Figure {aIdx + 1}
                        </span>
                        {att.caption ? ` — ${att.caption}` : att.filename ? ` — ${att.filename}` : ''}
                      </div>
                    </div>
                  )}

                  {isAudio && (
                    <div className="w-full max-w-md rounded-xl border border-line bg-surface p-3 shadow-xs">
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink truncate">
                        <Music size={14} className="text-gblue shrink-0" />
                        <span className="truncate">{att.caption || att.filename}</span>
                      </div>
                      <audio controls src={mediaSrc} className="w-full" />
                    </div>
                  )}

                  {isVideo && (
                    <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-2 shadow-xs">
                      <video controls src={mediaSrc} className="w-full rounded-lg max-h-[320px] bg-black" />
                      {(att.caption || att.filename) && (
                        <div className="mt-1 text-center text-xs text-ink-soft">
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
                      className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-gblue hover:bg-gblue-tint transition-colors"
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
                    className={`group/opt relative flex cursor-pointer items-center gap-3.5 rounded-xl border p-3.5 text-xs transition-all duration-200 ease-google select-none ${
                      isSelected
                        ? 'border-gblue bg-gblue-tint/40 shadow-xs text-ink ring-1 ring-gblue'
                        : 'border-line bg-white hover:bg-slate-50 hover:border-slate-300 text-ink-soft'
                    }`}
                  >
                    <span
                      className={`h-6 w-6 rounded-full border flex items-center justify-center font-sans text-xs font-semibold shrink-0 transition-all ${
                        isSelected
                          ? 'border-gblue bg-gblue text-white shadow-xs'
                          : 'border-slate-300 bg-white text-ink-soft group-hover/opt:border-gblue group-hover/opt:text-gblue'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="flex-1 font-sans text-[13px] leading-relaxed font-normal text-ink">{opt.body_md || opt.bodyMd}</span>
                    {isSelected ? (
                      <span className="flex items-center gap-1 rounded-full bg-gblue/10 px-2.5 py-0.5 text-[10px] font-bold text-gblue tracking-wide shrink-0">
                        <CheckCircle2 size={12} className="text-gblue" /> SELECTED
                      </span>
                    ) : (
                      <span className="h-4 w-4 rounded-full border border-slate-300 group-hover/opt:border-gblue shrink-0 transition-colors" />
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
      <div className="relative text-center pb-4 pt-2">
        <div className="flex items-center justify-center gap-3 mb-3">
          <img src="/logo-emblem.png" alt="UniEval" className="h-10 w-10 object-contain" />
          <span className="font-sans text-xl font-bold tracking-tight text-ink flex items-center gap-1">
            <span className="text-gblue">Uni</span><span className="text-gred">E</span><span className="text-gyellow">v</span><span className="text-ggreen">al</span>
          </span>
        </div>

        <div className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Department of {session?.departmentName || 'Academic Studies'}
        </div>

        {(session?.courseCode || session?.courseName) && (
          <div className="mt-1 flex items-center justify-center gap-2 text-xs text-ink-soft font-medium">
            <span className="text-ink-faint">COURSE:</span>
            <span className="font-semibold text-ink">
              {[session?.courseCode, session?.courseName].filter(Boolean).join(' — ')}
            </span>
          </div>
        )}

        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
          {session?.examTitle || 'Assessment Paper'}
        </h1>

        {/* Google 4-Color Strip */}
        <div className="google-quad-bar my-4 rounded-full" />

        {/* Candidate & Examination Meta Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-ink-soft">
          <div className="academic-pill">
            <Clock size={13} className="text-gblue" />
            <span>Time Allowed: <strong className="text-ink">{session?.durationMinutes || 60} min</strong></span>
          </div>
          <div className="academic-pill">
            <Award size={13} className="text-gblue" />
            <span>Total Marks: <strong className="text-ink">{totalPoints} pts</strong></span>
          </div>
          {session?.passingScore != null && (
            <div className="academic-pill">
              <span>Pass Score: <strong className="text-ink">{session.passingScore} pts</strong></span>
            </div>
          )}
          <div className="academic-pill border-gblue/30 bg-gblue-tint text-gblue font-semibold">
            <span>Candidate: <strong>{candidateName}</strong></span>
          </div>
        </div>
      </div>
    );
  }

  // Instructions to Candidates
  function renderStudentInstructions() {
    return (
      <div className="my-5 rounded-2xl border border-line bg-blue-50/50 p-4 text-xs leading-relaxed text-ink shadow-2xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gblue">
          <BookOpen size={15} className="text-gblue" />
          <span>Instructions to Candidates</span>
        </div>
        <p className="mt-1.5 text-ink-soft leading-relaxed">
          {session?.descriptionMd || 'Read each question carefully and provide your answer directly on this paper. Answers are saved automatically in real-time. Ensure you review all responses before final submission.'}
        </p>
        <div className="mt-2.5 flex items-center gap-2 text-[11px] font-medium text-gred border-t border-blue-100 pt-2">
          <ShieldAlert size={14} className="shrink-0 text-gred" />
          <span>Integrity Notice: Pasting content into answer fields is strictly monitored. Please type your answers manually.</span>
        </div>
      </div>
    );
  }

  // End of Examination & Submission Card
  function renderEndAndSubmitCard() {
    return (
      <div className="mt-8 pt-6">
        <div className="google-quad-bar my-4 rounded-full" />
        <div className="text-center font-sans text-xs font-semibold uppercase tracking-widest text-ink-faint">
          — End of Assessment Questions —
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-surface p-6 text-center shadow-xs">
          <p className="font-sans text-sm text-ink-soft">
            You have answered <strong className="text-gblue font-bold">{answeredCount}</strong> of <strong className="text-ink font-bold">{questions.length}</strong> questions.
          </p>

          {answeredCount < questions.length ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-1.5 text-xs text-amber-900">
              <AlertTriangle size={14} className="text-amber-700" />
              <span>You still have {questions.length - answeredCount} unanswered question(s).</span>
            </div>
          ) : (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-xs text-emerald-900 font-medium">
              <CheckCircle2 size={14} className="text-emerald-700" />
              <span>All questions have been answered and synchronized.</span>
            </div>
          )}

          <div className="mt-5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowSubmitModal(true)}
              className="btn-primary rounded-full py-2.5 px-8 text-xs font-bold shadow-xs hover:shadow-google"
            >
              <Send size={14} /> Submit Assessment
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
    <div className="fixed inset-0 z-40 overflow-y-auto bg-surface pb-20 selection:bg-gblue-tint selection:text-gblue font-sans">
      {/* Floating Anti-Paste Prohibited Warning Alert */}
      {pasteWarning && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full border border-gred bg-gred-tint px-6 py-3 text-xs sm:text-sm font-bold text-gred shadow-google animate-bounce">
          <ShieldAlert size={18} className="shrink-0 text-gred" />
          <span>Security Notice: Pasting is prohibited during this assessment. Please type your answers manually.</span>
        </div>
      )}

      {/* =========================================================================
          STICKY TOP GOOGLE WORKSPACE DOCK
         ========================================================================= */}
      <div className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md shadow-2xs transition-all">
        {/* Dynamic Exam Progress Bar in Google Blue */}
        <div className="h-1 w-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-gblue transition-all duration-300 ease-google"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mx-auto max-w-[1550px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Exam title & Cloud Sync Status */}
          <div className="flex items-center gap-3">
            <img src="/logo-emblem.png" alt="UniEval" className="h-7 w-7 object-contain hidden sm:block" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-sans font-bold text-ink text-sm sm:text-base">
                  {session?.examTitle}
                </span>
                <span className="hidden sm:inline font-sans text-xs text-ink-soft">
                  • {candidateName}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] mt-0.5 font-sans">
                <span className={saveStatus === 'saving' ? 'inline-flex items-center gap-1.5 text-gyellow font-medium' : 'inline-flex items-center gap-1.5 text-ggreen font-medium'}>
                  <span className={`h-1.5 w-1.5 rounded-full ${saveStatus === 'saving' ? 'bg-gyellow animate-ping' : 'bg-ggreen'}`} />
                  {saveStatus === 'saving' ? 'Saving answers…' : 'Synced & Protected'}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-ink-soft font-mono">
                  {answeredCount}/{questions.length} answered ({progressPct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Center: Live Timer in Google Pill Styling */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-sm font-bold shadow-2xs transition-all ${
                timerCritical
                  ? 'bg-gred text-white animate-pulse'
                  : timerWarning
                  ? 'bg-amber-100 text-amber-900 border border-amber-300 font-bold'
                  : 'bg-white text-ink border border-line hover:border-slate-300'
              }`}
            >
              <Clock size={15} className={timerCritical ? 'text-white animate-spin' : timerWarning ? 'text-amber-700' : 'text-gblue'} />
              <span>
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
            </div>

            {securityWarnings > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-gred-tint border border-gred/30 px-3 py-1 text-xs font-bold text-gred shadow-2xs font-mono">
                <ShieldAlert size={13} className="text-gred" /> {securityWarnings}
              </span>
            )}
          </div>

          {/* Right: View Mode Toggle & Submit Button */}
          <div className="flex items-center gap-2.5">
            {/* View Mode Toggle */}
            <div className="flex items-center rounded-full border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setPaperViewMode('single')}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  paperViewMode === 'single'
                    ? 'bg-white text-ink shadow-xs font-semibold'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                <FileText size={13} />
                <span>1 Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => setPaperViewMode('double')}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  paperViewMode === 'double'
                    ? 'bg-white text-ink shadow-xs font-semibold'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                <BookOpen size={13} />
                <span>2 Sheets</span>
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowSubmitModal(true)}
              className="btn-primary rounded-full px-5 py-2 text-xs font-semibold shadow-xs"
            >
              <Send size={13} /> Submit Paper
            </button>
          </div>
        </div>

        {/* Quick Question Jump Dock */}
        <div className="mx-auto max-w-[1550px] px-4 pb-2 pt-1 border-t border-line/60 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0 text-xs font-semibold text-ink-soft uppercase tracking-wider">
            <span>Questions:</span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {questions.map((q, idx) => {
              const isAnswered = !!answers[q.questionVersionId];
              const isCurrent = idx === activeExerciseIdx;

              return (
                <button
                  key={q.questionVersionId}
                  onClick={() => jumpToExercise(idx)}
                  className={`flex h-7 min-w-7 px-2.5 items-center justify-center rounded-full font-sans text-xs font-medium transition-all duration-200 active:scale-95 ${
                    isCurrent
                      ? 'bg-gblue text-white font-bold shadow-xs scale-105'
                      : isAnswered
                      ? 'bg-ggreen-tint text-ggreen font-bold border border-ggreen/30 hover:bg-ggreen/20'
                      : 'bg-white text-ink-soft hover:bg-slate-100 border border-line shadow-2xs'
                  }`}
                  title={`Question ${idx + 1}: ${isAnswered ? 'Answered ✓' : 'Pending'}`}
                >
                  {idx + 1}
                  {isAnswered && <span className="ms-0.5 text-[9px] text-ggreen">✓</span>}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] text-ink-soft shrink-0 font-sans hidden md:block">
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

                <div className="mt-8 border-t border-line pt-3 flex items-center justify-between text-xs text-ink-faint font-sans">
                  <span>Sheet 1 of 2</span>
                  <span>(Turn Over — Continued on Sheet 2 →)</span>
                </div>
              </div>

              {/* SHEET 2 */}
              <div className="academic-sheet p-6 sm:p-9">
                {/* Sheet 2 Continuation Header */}
                <div className="border-b border-line pb-3 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
                    Department of Academic Studies
                  </div>
                  <div className="mt-1 text-lg font-bold tracking-tight text-ink font-sans">
                    {session?.examTitle || 'Assessment'} — Continuation Sheet
                  </div>
                  <div className="mt-1 font-sans text-xs text-ink-soft flex items-center justify-center gap-3">
                    <span>Candidate: <strong>{candidateName}</strong></span>
                    <span>•</span>
                    <span>Sheet 2 of 2</span>
                  </div>
                </div>

                <div>
                  {sheet2Questions.map((q, subIdx) => renderStudentExercise(q, splitIdx + subIdx))}
                </div>

                {renderEndAndSubmitCard()}

                <div className="mt-8 border-t border-line pt-3 flex items-center justify-between text-xs text-ink-faint font-sans">
                  <span>Sheet 2 of 2</span>
                  <span>End of Questions</span>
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

              <div className="mt-8 border-t border-line pt-3 flex items-center justify-between text-xs text-ink-faint font-sans">
                <span>UniEval Assessment Paper</span>
                <span>Total Questions: {questions.length}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Submit Confirmation Modal (Google Material Style) */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in" style={{ zIndex: 9999 }}>
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-7 sm:p-8 shadow-google-modal animate-in zoom-in-95">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gblue-tint text-gblue mb-4 shadow-xs">
              <Send size={22} />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-ink font-sans">Submit Assessment Paper?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              You have completed <strong className="font-bold text-ink">{answeredCount}</strong> of <strong className="font-bold text-ink">{questions.length}</strong> questions ({progressPct}%).
            </p>

            {answeredCount < questions.length && (
              <div className="mt-3.5 flex items-center gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <AlertTriangle size={16} className="shrink-0 text-amber-700" />
                <span>Notice: You still have <strong>{questions.length - answeredCount} unanswered</strong> question(s)!</span>
              </div>
            )}

            <p className="mt-3 text-xs text-ink-faint">
              Once submitted, your responses will be submitted for grading and cannot be altered.
            </p>

            <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-line/60">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitModal(false)}
                className="btn-quiet text-xs py-2 px-5 rounded-full"
              >
                Continue Answering
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="btn-primary text-xs py-2 px-6 font-semibold rounded-full shadow-xs hover:shadow-google"
              >
                {submitting ? t('common.loading') : 'Yes, Submit Assessment'}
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
