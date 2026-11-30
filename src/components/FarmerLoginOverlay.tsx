import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  Mail,
  Plus,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import {
  getAdminClaimStatus,
  type AdminClaimStatus,
  type EmailAdminAuthPayload,
} from '../firebase/adminService';
import {
  SCHOOL_GRADES,
  SUPPORTER_ROLES,
  type EmailParentAuthPayload,
  type EmailStudentAuthPayload,
  type ParentLoginPayload,
  type SchoolGrade,
  type StudentLoginMetadata,
  type SupporterRole,
} from '../firebase/firebaseClient';

type LoginTab = 'student' | 'parent' | 'admin';
type AuthMethod = 'email' | 'passcode';
type EmailAction = 'signin' | 'register' | 'reset';

interface FarmerLoginOverlayProps {
  onStudentLogin: (
    farmerName: string,
    passcode: string,
    meta: StudentLoginMetadata
  ) => Promise<void>;
  onStudentEmailAuth: (payload: EmailStudentAuthPayload) => Promise<void>;
  onParentLogin: (payload: ParentLoginPayload) => Promise<void>;
  onParentEmailAuth: (payload: EmailParentAuthPayload) => Promise<void>;
  onAdminLogin: (adminName: string, passcode: string) => Promise<void>;
  onAdminEmailAuth: (payload: EmailAdminAuthPayload) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  loading: boolean;
  errorMsg: string | null;
  onClearError?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const FarmerLoginOverlay: React.FC<FarmerLoginOverlayProps> = ({
  onStudentLogin,
  onStudentEmailAuth,
  onParentLogin,
  onParentEmailAuth,
  onAdminLogin,
  onAdminEmailAuth,
  onSendPasswordReset,
  loading,
  errorMsg,
  onClearError,
}) => {
  const [activeTab, setActiveTab] = useState<LoginTab>('student');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');
  const [emailAction, setEmailAction] = useState<EmailAction>('signin');

  // Shared Email + Password fields
  const [emailInput, setEmailInput] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [showEmailPass, setShowEmailPass] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  // Student fields
  const [farmerName, setFarmerName] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [studentSchoolName, setStudentSchoolName] = useState('');
  const [studentGrade, setStudentGrade] = useState<SchoolGrade>('Grade 4');
  const [teacherName, setTeacherName] = useState('');

  // Parent / Sponsor / Teacher / Family fields
  const [supporterRole, setSupporterRole] = useState<SupporterRole>('parent');
  const [parentPseudonym, setParentPseudonym] = useState('');
  const [parentPassword, setParentPassword] = useState('');
  const [parentSchoolName, setParentSchoolName] = useState('');
  const [parentGrades, setParentGrades] = useState<SchoolGrade[]>(['Grade 4']);

  // Admin fields
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminStatus, setAdminStatus] = useState<AdminClaimStatus | null>(null);
  const [showStudentPass, setShowStudentPass] = useState(false);
  const [showParentPass, setShowParentPass] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  useEffect(() => {
    if (activeTab !== 'admin') return;
    let mounted = true;
    void getAdminClaimStatus()
      .then((status) => {
        if (mounted) {
          setAdminStatus(status);
          if (status?.claimed && emailAction === 'register') {
            setEmailAction('signin');
          }
        }
      })
      .catch(() => {
        if (mounted) setAdminStatus(null);
      });
    return () => {
      mounted = false;
    };
  }, [activeTab, emailAction]);

  const validEmail = EMAIL_PATTERN.test(emailInput.trim());
  const validEmailPassword = emailPassword.length >= 6;

  const canSubmitEmail = (() => {
    if (loading) return false;
    if (emailAction === 'reset') {
      return validEmail;
    }
    if (!validEmail || !validEmailPassword) return false;
    if (emailAction === 'signin') return true;
    if (activeTab === 'student') {
      return farmerName.trim().length > 0 && studentSchoolName.trim().length > 0;
    }
    if (activeTab === 'parent') {
      return (
        parentPseudonym.trim().length > 0 &&
        parentSchoolName.trim().length > 0 &&
        parentGrades.length > 0
      );
    }
    return !adminStatus?.claimed && adminName.trim().length > 0;
  })();

  const canSubmitStudentPasscode =
    farmerName.trim().length > 0 &&
    studentPassword.trim().length > 0 &&
    !loading;

  const canSubmitParentPasscode =
    parentPseudonym.trim().length > 0 &&
    parentPassword.trim().length > 0 &&
    parentSchoolName.trim().length > 0 &&
    parentGrades.length > 0 &&
    !loading;

  const canSubmitAdminPasscode =
    adminName.trim().length > 0 && adminPassword.trim().length >= 4 && !loading;

  const canSubmit =
    authMethod === 'email'
      ? canSubmitEmail
      : activeTab === 'student'
        ? canSubmitStudentPasscode
        : activeTab === 'admin'
          ? canSubmitAdminPasscode
          : canSubmitParentPasscode;

  const handleSwitchTab = (tab: LoginTab) => {
    setActiveTab(tab);
    setResetSentTo(null);
    if (tab === 'admin' && adminStatus?.claimed && emailAction === 'register') {
      setEmailAction('signin');
    }
    onClearError?.();
  };

  const handleSwitchMethod = (method: AuthMethod) => {
    setAuthMethod(method);
    setResetSentTo(null);
    onClearError?.();
  };

  const handleSwitchEmailAction = (action: EmailAction) => {
    setEmailAction(action);
    setResetSentTo(null);
    onClearError?.();
  };

  const handleAddParentGrade = () => {
    if (parentGrades.length >= SCHOOL_GRADES.length) return;
    const nextAvailable =
      SCHOOL_GRADES.find((g) => !parentGrades.includes(g)) ?? SCHOOL_GRADES[0];
    setParentGrades((prev) => [...prev, nextAvailable]);
  };

  const handleChangeParentGrade = (index: number, value: SchoolGrade) => {
    setParentGrades((prev) => prev.map((g, i) => (i === index ? value : g)));
  };

  const handleRemoveParentGrade = (index: number) => {
    if (parentGrades.length <= 1) return;
    setParentGrades((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (authMethod === 'email') {
      if (emailAction === 'reset') {
        const clean = emailInput.trim().toLowerCase();
        try {
          await onSendPasswordReset(clean);
          setResetSentTo(clean);
        } catch {
          setResetSentTo(null);
        }
        return;
      }

      const mode = emailAction === 'register' ? 'register' : 'signin';

      if (activeTab === 'student') {
        const trimmedTeacher = teacherName.trim();
        await onStudentEmailAuth({
          mode,
          email: emailInput,
          password: emailPassword,
          farmerName: farmerName.trim() || undefined,
          meta:
            studentSchoolName.trim().length > 0
              ? {
                  schoolName: studentSchoolName,
                  grade: studentGrade,
                  ...(trimmedTeacher ? { teacherName: trimmedTeacher } : {}),
                }
              : undefined,
        });
        return;
      }

      if (activeTab === 'admin') {
        await onAdminEmailAuth({
          mode,
          email: emailInput,
          password: emailPassword,
          adminName: adminName.trim() || undefined,
        });
        return;
      }

      const uniqueGrades = Array.from(new Set(parentGrades));
      await onParentEmailAuth({
        mode,
        email: emailInput,
        password: emailPassword,
        role: supporterRole,
        pseudonym: parentPseudonym.trim() || undefined,
        schoolName: parentSchoolName.trim() || undefined,
        grades: uniqueGrades,
      });
      return;
    }

    if (activeTab === 'student') {
      const trimmedTeacher = teacherName.trim();
      await onStudentLogin(farmerName, studentPassword, {
        schoolName: studentSchoolName,
        grade: studentGrade,
        ...(trimmedTeacher ? { teacherName: trimmedTeacher } : {}),
      });
      return;
    }

    if (activeTab === 'admin') {
      await onAdminLogin(adminName, adminPassword);
      return;
    }

    const uniqueGrades = Array.from(new Set(parentGrades));
    await onParentLogin({
      role: supporterRole,
      pseudonym: parentPseudonym,
      passcode: parentPassword,
      schoolName: parentSchoolName,
      grades: uniqueGrades,
    });
  };

  const accentBg =
    activeTab === 'student'
      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
      : activeTab === 'admin'
        ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
        : 'bg-amber-600 hover:bg-amber-500 text-white cursor-pointer';

  const submitLabel = (() => {
    if (loading) {
      if (authMethod === 'email' && emailAction === 'reset') return 'Sending Reset Email...';
      if (activeTab === 'student') return 'Loading Farm...';
      if (activeTab === 'admin') return 'Verifying Admin...';
      return 'Opening Portal...';
    }
    if (authMethod === 'email') {
      if (emailAction === 'reset') return 'Send Password Reset Email';
      if (emailAction === 'register') {
        if (activeTab === 'student') return 'Create Account & Enter Workshop';
        if (activeTab === 'admin') return 'Claim Admin with Email';
        return 'Create Account & Enter Portal';
      }
      if (activeTab === 'student') return 'Sign In to Workshop';
      if (activeTab === 'admin') return 'Sign In as Admin';
      return 'Sign In to Parent Portal';
    }
    if (activeTab === 'student') return 'Enter Workshop';
    if (activeTab === 'admin') {
      return adminStatus?.claimed ? 'Sign In as Admin' : 'Claim Admin & Enter';
    }
    return 'Enter Parent Portal';
  })();

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-950/80 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-slate-950 border border-emerald-500/40 p-6 shadow-2xl my-auto"
      >
        <div className="flex items-center gap-2.5 text-emerald-400">
          <Sprout className="w-5 h-5" />
          <span className="text-xs font-mono font-semibold uppercase tracking-wider">
            Game X Africa · El Niño Lab
          </span>
        </div>

        <h1 className="mt-2 text-xl font-bold text-white">
          {activeTab === 'student'
            ? 'Student Check-In'
            : activeTab === 'admin'
              ? 'Admin Control Check-In'
              : 'Supporter & Parent Check-In'}
        </h1>

        {/* Split Login Three-Tab Toggle */}
        <div
          role="tablist"
          aria-label="Login role selector"
          className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900 p-1 border border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'student'}
            onClick={() => handleSwitchTab('student')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 px-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'student'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            <span>Student</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'parent'}
            onClick={() => handleSwitchTab('parent')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 px-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'parent'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
            <span>Parent</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'admin'}
            onClick={() => handleSwitchTab('admin')}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 px-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'admin'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Admin</span>
          </button>
        </div>

        {/* Auth Method Selector: Email (with Email Password Reset) vs Quick Name + Passcode */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/70 p-1 border border-slate-800/90">
          <button
            type="button"
            onClick={() => handleSwitchMethod('email')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
              authMethod === 'email'
                ? 'bg-slate-800 text-white border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Email &amp; Password</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMethod('passcode')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
              authMethod === 'passcode'
                ? 'bg-slate-800 text-white border border-slate-600'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>Name + Passcode</span>
          </button>
        </div>

        {authMethod === 'email' ? (
          <div className="mt-4 space-y-3">
            {emailAction === 'reset' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-300">
                    Reset Password via Email
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSwitchEmailAction('signin')}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Enter the email address used for your account. We will send you a password reset link so you can choose a new password without losing your progress.
                </p>

                <div>
                  <label
                    htmlFor="reset-email-input"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Account Email
                  </label>
                  <input
                    id="reset-email-input"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    autoComplete="email"
                    placeholder="name@example.com"
                    autoFocus
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {resetSentTo && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3 text-xs text-emerald-200 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>
                      If an account exists for <strong>{resetSentTo}</strong>, a password reset email has been sent. Please check your inbox and spam/junk folder.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchEmailAction('signin')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      emailAction === 'signin'
                        ? 'bg-slate-800 text-white border border-slate-600'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  {!(activeTab === 'admin' && adminStatus?.claimed) && (
                    <button
                      type="button"
                      onClick={() => handleSwitchEmailAction('register')}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        emailAction === 'register'
                          ? 'bg-slate-800 text-white border border-slate-600'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Create Account
                    </button>
                  )}
                </div>

                {activeTab === 'admin' && (
                  <div className="rounded-xl bg-sky-950/40 border border-sky-500/35 p-3 text-xs text-sky-200 leading-relaxed">
                    {adminStatus?.claimed
                      ? `Primary Admin (${adminStatus.primaryAdminName ?? 'Claimed'}) is registered. Sign in with your Admin email & password.`
                      : 'First-Run Admin Setup: No primary admin has been claimed yet. Switch to Create Account to claim Admin access with your email.'}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email-input"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email-input"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    autoComplete="email"
                    placeholder={
                      activeTab === 'student'
                        ? 'student@school.org or parent+name@gmail.com'
                        : 'you@example.com'
                    }
                    autoFocus
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password-input"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Password {emailAction === 'register' ? '(min 6 characters)' : ''}
                    </label>
                    {emailAction === 'signin' && (
                      <button
                        type="button"
                        onClick={() => handleSwitchEmailAction('reset')}
                        className="text-xs font-medium text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password-input"
                      type={showEmailPass ? 'text' : 'password'}
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      autoComplete={
                        emailAction === 'register' ? 'new-password' : 'current-password'
                      }
                      placeholder={
                        emailAction === 'register' ? 'At least 6 characters' : 'Your password'
                      }
                      className="w-full rounded-lg bg-slate-900 border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmailPass((v) => !v)}
                      aria-label={showEmailPass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showEmailPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {emailAction === 'register' && activeTab === 'student' && (
                  <>
                    <div>
                      <label
                        htmlFor="email-farmer-name-input"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Farmer Name
                      </label>
                      <input
                        id="email-farmer-name-input"
                        type="text"
                        value={farmerName}
                        onChange={(e) => setFarmerName(e.target.value)}
                        maxLength={40}
                        placeholder="e.g. Thabo M."
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email-student-school-input"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        School Name
                      </label>
                      <input
                        id="email-student-school-input"
                        type="text"
                        value={studentSchoolName}
                        onChange={(e) => setStudentSchoolName(e.target.value)}
                        maxLength={100}
                        placeholder="Type your school name"
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="email-student-grade-select"
                          className="block text-xs font-medium text-slate-300 mb-1"
                        >
                          Grade
                        </label>
                        <select
                          id="email-student-grade-select"
                          value={studentGrade}
                          onChange={(e) => setStudentGrade(e.target.value as SchoolGrade)}
                          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                        >
                          {SCHOOL_GRADES.map((grade) => (
                            <option key={grade} value={grade}>
                              {grade}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="email-student-teacher-input"
                          className="block text-xs font-medium text-slate-300 mb-1"
                        >
                          Teacher <span className="text-slate-400">(Optional)</span>
                        </label>
                        <input
                          id="email-student-teacher-input"
                          type="text"
                          value={teacherName}
                          onChange={(e) => setTeacherName(e.target.value)}
                          maxLength={60}
                          placeholder="Optional"
                          className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                {emailAction === 'register' && activeTab === 'parent' && (
                  <>
                    <div>
                      <label
                        htmlFor="email-supporter-role-select"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Your Role
                      </label>
                      <select
                        id="email-supporter-role-select"
                        value={supporterRole}
                        onChange={(e) => setSupporterRole(e.target.value as SupporterRole)}
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                      >
                        {SUPPORTER_ROLES.map((roleOpt) => (
                          <option key={roleOpt.id} value={roleOpt.id}>
                            {roleOpt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="email-parent-pseudonym-input"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Supporter / Parent Name
                      </label>
                      <input
                        id="email-parent-pseudonym-input"
                        type="text"
                        value={parentPseudonym}
                        onChange={(e) => setParentPseudonym(e.target.value)}
                        maxLength={40}
                        placeholder="e.g. GreenGuardian"
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email-parent-school-input"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Child&apos;s School Name
                      </label>
                      <input
                        id="email-parent-school-input"
                        type="text"
                        value={parentSchoolName}
                        onChange={(e) => setParentSchoolName(e.target.value)}
                        maxLength={100}
                        placeholder="Type your child's school name"
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="email-parent-grade-select-0"
                        className="block text-xs font-medium text-slate-300 mb-1"
                      >
                        Child&apos;s Grade
                      </label>
                      <div className="space-y-2">
                        {parentGrades.map((gradeValue, index) => (
                          <div key={`email-parent-grade-row-${index}`} className="flex items-center gap-2">
                            <select
                              id={`email-parent-grade-select-${index}`}
                              value={gradeValue}
                              onChange={(e) =>
                                handleChangeParentGrade(index, e.target.value as SchoolGrade)
                              }
                              className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                            >
                              {SCHOOL_GRADES.map((grade) => (
                                <option key={grade} value={grade}>
                                  {grade}
                                </option>
                              ))}
                            </select>
                            {parentGrades.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParentGrade(index)}
                                aria-label={`Remove grade ${gradeValue}`}
                                className="rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {parentGrades.length < SCHOOL_GRADES.length && (
                        <button
                          type="button"
                          onClick={handleAddParentGrade}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Add another grade</span>
                        </button>
                      )}
                    </div>
                  </>
                )}

                {emailAction === 'register' && activeTab === 'admin' && !adminStatus?.claimed && (
                  <div>
                    <label
                      htmlFor="email-admin-name-input"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Admin Name
                    </label>
                    <input
                      id="email-admin-name-input"
                      type="text"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      maxLength={40}
                      placeholder="e.g. Coordinator"
                      className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        ) : activeTab === 'student' ? (
          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="farmer-name-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Farmer Name
              </label>
              <input
                id="farmer-name-input"
                type="text"
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                maxLength={40}
                placeholder="e.g. Thabo"
                autoFocus
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="farmer-passcode-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Password (any letters or numbers)
              </label>
              <div className="relative">
                <input
                  id="farmer-passcode-input"
                  type={showStudentPass ? 'text' : 'password'}
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Your secret password"
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowStudentPass((v) => !v)}
                  aria-label={showStudentPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showStudentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Use the exact same Farmer Name + Password next time, or choose Email &amp; Password above for email reset recovery.
              </p>
            </div>

            <div>
              <label
                htmlFor="student-school-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                School Name <span className="text-slate-400">(Optional when returning)</span>
              </label>
              <input
                id="student-school-input"
                type="text"
                value={studentSchoolName}
                onChange={(e) => setStudentSchoolName(e.target.value)}
                maxLength={100}
                placeholder="Type your school name"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="student-grade-select"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Grade
              </label>
              <select
                id="student-grade-select"
                value={studentGrade}
                onChange={(e) => setStudentGrade(e.target.value as SchoolGrade)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {SCHOOL_GRADES.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="student-teacher-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Teacher&apos;s Name <span className="text-slate-400">(Optional)</span>
              </label>
              <input
                id="student-teacher-input"
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                maxLength={60}
                placeholder="Optional"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        ) : activeTab === 'parent' ? (
          <div className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="supporter-role-select"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Your Role
              </label>
              <select
                id="supporter-role-select"
                value={supporterRole}
                onChange={(e) => setSupporterRole(e.target.value as SupporterRole)}
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              >
                {SUPPORTER_ROLES.map((roleOpt) => (
                  <option key={roleOpt.id} value={roleOpt.id}>
                    {roleOpt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="parent-pseudonym-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Supporter / Parent Pseudonym
              </label>
              <input
                id="parent-pseudonym-input"
                type="text"
                value={parentPseudonym}
                onChange={(e) => setParentPseudonym(e.target.value)}
                maxLength={40}
                placeholder="e.g. GreenGuardian"
                autoFocus
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="parent-password-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Password (any letters or numbers)
              </label>
              <div className="relative">
                <input
                  id="parent-password-input"
                  type={showParentPass ? 'text' : 'password'}
                  value={parentPassword}
                  onChange={(e) => setParentPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Your secret password"
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowParentPass((v) => !v)}
                  aria-label={showParentPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showParentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="parent-school-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Child&apos;s School Name
              </label>
              <input
                id="parent-school-input"
                type="text"
                value={parentSchoolName}
                onChange={(e) => setParentSchoolName(e.target.value)}
                maxLength={100}
                placeholder="Type your child's school name"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="parent-grade-select-0"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Child&apos;s Grade
              </label>
              <div className="space-y-2">
                {parentGrades.map((gradeValue, index) => (
                  <div key={`parent-grade-row-${index}`} className="flex items-center gap-2">
                    <select
                      id={`parent-grade-select-${index}`}
                      value={gradeValue}
                      onChange={(e) =>
                        handleChangeParentGrade(index, e.target.value as SchoolGrade)
                      }
                      className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                    >
                      {SCHOOL_GRADES.map((grade) => (
                        <option key={grade} value={grade}>
                          {grade}
                        </option>
                      ))}
                    </select>
                    {parentGrades.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveParentGrade(index)}
                        aria-label={`Remove grade ${gradeValue}`}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {parentGrades.length < SCHOOL_GRADES.length && (
                <button
                  type="button"
                  onClick={handleAddParentGrade}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add another grade</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl bg-sky-950/40 border border-sky-500/35 p-3 text-xs text-sky-200 leading-relaxed">
              {adminStatus?.claimed
                ? `Primary Admin (${adminStatus.primaryAdminName ?? 'Claimed'}) is registered. Enter your Admin Name and passcode to unlock Competition Timer, Challenge Rules, and Document Uploads.`
                : 'First-Run Admin Setup: No primary admin has been claimed yet. Choose your Admin Name and passcode (4+ chars) to register as the Admin.'}
            </div>

            <div>
              <label
                htmlFor="admin-name-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Admin Name
              </label>
              <input
                id="admin-name-input"
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                maxLength={40}
                placeholder="e.g. Coordinator"
                autoFocus
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Admin Passcode (min 4 characters)
              </label>
              <div className="relative">
                <input
                  id="admin-passcode-input"
                  type={showAdminPass ? 'text' : 'password'}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter admin passcode"
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPass((v) => !v)}
                  aria-label={showAdminPass ? 'Hide passcode' : 'Show passcode'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="mt-3 text-xs text-rose-400 font-medium leading-relaxed">{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className={`mt-5 w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-colors ${
            canSubmit ? accentBg : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span>{submitLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
