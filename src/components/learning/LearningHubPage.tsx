import React, { useState } from 'react';
import { Award, CheckCircle2, Circle, Printer, Search, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { computeCourseProgress } from '../../lib/economics';
import { BrandLogoMark } from '../ui/BrandLogo';
import type { Course, StudentCertificate, UserProfile } from '../../types/index';

interface LearningHubPageProps {
  courses: Course[];
  user: UserProfile | null;
  token: string | null;
  onRequireAuth: () => void;
  onRefreshCourses: () => void;
}

export function LearningHubPage({
  courses,
  user,
  token,
  onRequireAuth,
  onRefreshCourses,
}: LearningHubPageProps) {
  const [activeCourseId, setActiveCourseId] = useState<string>(courses[0]?.id || '');
  const [activeLessonId, setActiveLessonId] = useState<string>(
    courses[0]?.lessons[0]?.id || '',
  );
  const [certificate, setCertificate] = useState<StudentCertificate | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    certificate?: StudentCertificate;
    error?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];
  const activeLesson =
    activeCourse?.lessons.find((l) => l.id === activeLessonId) || activeCourse?.lessons[0];

  const completedIds = activeCourse
    ? activeCourse.lessons.filter((l) => l.completed).map((l) => l.id)
    : [];
  const progress = computeCourseProgress(activeCourse?.lessons.length || 0, completedIds);

  const handleSelectCourse = (course: Course) => {
    setActiveCourseId(course.id);
    setActiveLessonId(course.lessons[0]?.id || '');
    setCertificate(null);
    setError(null);
  };

  const handleToggleLesson = async (lessonId: string) => {
    if (!token || !activeCourse) {
      onRequireAuth();
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await apiRequest(`/api/courses/${activeCourse.id}/lessons/${lessonId}/toggle`, {
        method: 'POST',
        token,
      });
      await onRefreshCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update lesson progress.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateCertificate = async () => {
    if (!token || !activeCourse) {
      onRequireAuth();
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ certificate: StudentCertificate }>(
        `/api/courses/${activeCourse.id}/certificate`,
        {
          method: 'POST',
          token,
        },
      );
      setCertificate(res.certificate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue certificate.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifyResult(null);
    try {
      const res = await apiRequest<{ valid: boolean; certificate: StudentCertificate }>(
        `/api/certificates/verify/${encodeURIComponent(verifyCode.trim())}`,
      );
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        valid: false,
        error: err instanceof Error ? err.message : 'Certificate not found.',
      });
    }
  };

  return (
    <div className="bg-[#F8F6EF] text-[#0E0E0E] min-h-screen">
      {/* Header */}
      <section className="bg-[#0E0E0E] text-[#F8F6EF] border-b border-[#D4AF7C]/20 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF7C]">
              T.AI STUDIO Academy
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl">Learning Hub</h1>
            <p className="text-sm sm:text-base text-[#F8F6EF]/75 max-w-2xl leading-relaxed">
              Practical courses teaching AI video direction, structured prompt architecture, and
              creative production workflows. Complete all lessons in any course to receive an
              officially verifiable T.AI STUDIO student certificate.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-video rounded-sm overflow-hidden border border-[#D4AF7C]/25">
              <img
                src="/src/assets/images/learn_academy_atelier_1796595088314.jpg"
                alt="T.AI STUDIO Learning Hub atelier"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Course Catalogue Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {courses.map((course) => {
            const isSelected = activeCourse?.id === course.id;
            const cCompleted = course.lessons.filter((l) => l.completed).length;
            const cProg = computeCourseProgress(
              course.lessons.length,
              course.lessons.filter((l) => l.completed).map((l) => l.id),
            );
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => handleSelectCourse(course)}
                className={`text-left p-6 rounded-sm border transition-colors flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'bg-[#0E0E0E] text-[#F8F6EF] border-[#D4AF7C]'
                    : 'bg-white text-[#0E0E0E] border-[#6B5B4E]/20 hover:border-[#0E0E0E]'
                }`}
              >
                <div className="space-y-2">
                  <p
                    className={`text-[11px] tracking-[0.14em] uppercase ${
                      isSelected ? 'text-[#D4AF7C]' : 'text-[#6B5B4E]'
                    }`}
                  >
                    {course.level} · {course.durationLabel}
                  </p>
                  <h2 className="font-editorial text-xl leading-snug">{course.title}</h2>
                  <p
                    className={`text-xs leading-relaxed ${
                      isSelected ? 'text-[#F8F6EF]/75' : 'text-[#6B5B4E]'
                    }`}
                  >
                    {course.subtitle}
                  </p>
                </div>
                <div className="space-y-1.5 w-full">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span>
                      {cCompleted}/{course.lessons.length} lessons
                    </span>
                    <span>{cProg.percent}%</span>
                  </div>
                  <div className="h-1.5 bg-[#6B5B4E]/25 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF7C] transition-all"
                      style={{ width: `${cProg.percent}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Course Workspace */}
        {activeCourse && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Curriculum Sidebar */}
            <aside className="lg:col-span-4 bg-white border border-[#6B5B4E]/20 rounded-sm p-6 space-y-5">
              <div className="space-y-1 pb-4 border-b border-[#6B5B4E]/15">
                <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">
                  Instructor: {activeCourse.instructorName}
                </p>
                <h3 className="font-editorial text-2xl">{activeCourse.title}</h3>
                <p className="text-xs font-mono tabular-nums text-[#6B5B4E]">
                  Progress: {progress.completed}/{progress.total} ({progress.percent}%)
                </p>
              </div>

              <ul className="space-y-2">
                {activeCourse.lessons.map((lesson) => {
                  const isCurrent = activeLesson?.id === lesson.id;
                  return (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => setActiveLessonId(lesson.id)}
                        className={`w-full text-left p-3 rounded-sm border text-xs flex items-start gap-2.5 transition-colors ${
                          isCurrent
                            ? 'bg-[#0E0E0E] text-[#F8F6EF] border-[#0E0E0E]'
                            : 'bg-[#F8F6EF] text-[#0E0E0E] border-transparent hover:border-[#6B5B4E]/30'
                        }`}
                      >
                        {lesson.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#D4AF7C] shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-0.5">
                          <p className="opacity-65 text-[10px] uppercase tracking-wider">
                            {lesson.moduleTitle}
                          </p>
                          <p className="font-medium">{lesson.lessonTitle}</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 border-t border-[#6B5B4E]/15 space-y-3">
                <button
                  type="button"
                  onClick={handleGenerateCertificate}
                  disabled={busy || !progress.eligibleForCertificate}
                  className="w-full py-3 text-xs font-medium tracking-wider uppercase bg-[#D4AF7C] text-[#0E0E0E] rounded-sm hover:bg-[#E8CFC6] disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4" />
                  {progress.eligibleForCertificate
                    ? 'Claim Branded Certificate'
                    : `Complete ${progress.total - progress.completed} more lesson(s)`}
                </button>
                {!user && (
                  <p className="text-[11px] text-[#6B5B4E] text-center">
                    Sign in to track lesson completion and earn certificates.
                  </p>
                )}
              </div>
            </aside>

            {/* Lesson Content & Certificate Display */}
            <div className="lg:col-span-8 space-y-6">
              {error && (
                <div className="p-3 text-xs bg-[#DC2626]/10 border border-[#DC2626]/30 text-[#991B1B] rounded-sm">
                  {error}
                </div>
              )}

              {activeLesson && (
                <div className="bg-white border border-[#6B5B4E]/20 rounded-sm p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#6B5B4E]/15">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#6B5B4E]">
                        {activeLesson.moduleTitle} · {activeLesson.durationMinutes} min
                      </p>
                      <h3 className="font-editorial text-2xl sm:text-3xl mt-1">
                        {activeLesson.lessonTitle}
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleLesson(activeLesson.id)}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium tracking-wider uppercase rounded-sm border transition-colors ${
                        activeLesson.completed
                          ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                          : 'bg-[#0E0E0E] text-[#F8F6EF] border-[#0E0E0E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {activeLesson.completed ? 'Completed' : 'Mark Lesson Complete'}
                    </button>
                  </div>

                  <div className="text-base text-[#0E0E0E]/85 leading-relaxed whitespace-pre-line">
                    {activeLesson.contentMarkdown}
                  </div>

                  {activeLesson.resourceNote && (
                    <div className="p-4 bg-[#F8F6EF] border border-[#D4AF7C]/35 rounded-sm text-sm text-[#6B5B4E]">
                      <strong className="text-[#0E0E0E]">Action Exercise: </strong>
                      {activeLesson.resourceNote}
                    </div>
                  )}
                </div>
              )}

              {/* Branded T.AI STUDIO Certificate */}
              {certificate && (
                <div className="bg-[#0E0E0E] text-[#F8F6EF] border-2 border-[#D4AF7C] rounded-sm p-8 sm:p-10 space-y-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <BrandLogoMark size="md" />
                      <div>
                        <p className="font-editorial text-xl tracking-[0.14em]">T.AI STUDIO</p>
                        <p className="text-[11px] tracking-[0.2em] uppercase text-[#D4AF7C]">
                          Certificate of Completion
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#D4AF7C]/40 text-[#D4AF7C] rounded-sm hover:border-[#D4AF7C]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>

                  <div className="py-4 border-y border-[#D4AF7C]/25 space-y-2">
                    <p className="text-xs uppercase tracking-widest text-[#F8F6EF]/60">
                      This certifies that
                    </p>
                    <p className="font-editorial text-3xl sm:text-4xl text-[#D4AF7C]">
                      {certificate.learnerName}
                    </p>
                    <p className="text-sm text-[#F8F6EF]/80 pt-1">
                      has successfully completed all required curriculum modules for
                    </p>
                    <p className="font-editorial text-2xl text-[#F8F6EF]">
                      {certificate.courseTitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-6 text-xs">
                    <div>
                      <p className="font-editorial text-base text-[#F8F6EF]">Christiana Ekeada</p>
                      <p className="text-[#F8F6EF]/60">Founder & CEO, T.AI STUDIO</p>
                    </div>
                    <div className="text-right font-mono space-y-1">
                      <p className="text-[#D4AF7C]">ID: {certificate.certificateCode}</p>
                      <p className="text-[#F8F6EF]/60">
                        Issued: {new Date(certificate.issuedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Public Certificate Verification Lookup */}
        <div className="p-8 bg-white border border-[#6B5B4E]/20 rounded-sm">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs tracking-wider uppercase text-[#6B5B4E]">
                <ShieldCheck className="w-4 h-4 text-[#D4AF7C]" />
                Credential Registry
              </div>
              <h2 className="font-editorial text-2xl">Verify a Student Certificate</h2>
              <p className="text-xs text-[#6B5B4E]">
                Enter a T.AI STUDIO certificate verification code to confirm authenticity.
              </p>
            </div>
            <div className="md:col-span-7 space-y-3">
              <form onSubmit={handleVerifyCertificate} className="flex gap-2">
                <label htmlFor="verify-cert-code" className="sr-only">
                  Certificate verification code
                </label>
                <input
                  id="verify-cert-code"
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="e.g. TAI-CERT-2026-CINEMA-..."
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#6B5B4E]/30 rounded-sm focus:outline-none focus:border-[#D4AF7C]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium tracking-wider uppercase bg-[#0E0E0E] text-[#F8F6EF] rounded-sm"
                >
                  <Search className="w-3.5 h-3.5 text-[#D4AF7C]" />
                  Verify
                </button>
              </form>
              {verifyResult && (
                <div
                  className={`p-3 text-xs rounded-sm border ${
                    verifyResult.valid
                      ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#15803D]'
                      : 'bg-[#DC2626]/10 border-[#DC2626]/30 text-[#991B1B]'
                  }`}
                >
                  {verifyResult.valid && verifyResult.certificate ? (
                    <span>
                      Verified Valid · {verifyResult.certificate.learnerName} —{' '}
                      {verifyResult.certificate.courseTitle} (
                      {verifyResult.certificate.certificateCode})
                    </span>
                  ) : (
                    <span>{verifyResult.error}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
