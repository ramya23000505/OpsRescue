import { useEffect, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiGetRoleFields, ApiError } from '../services/api';
import {
  DEFAULT_ROLE_FIELDS,
  REGISTRATION_ROLES,
  ROLE_DASHBOARD_PATHS,
  USER_ROLES,
  type CommonRegistrationField,
  type RegisterPayload,
  type RegistrationRole,
  type RoleFieldKey,
  type RoleFieldsResponse,
  type UserRole,
} from '../types/auth';

const commonFieldDetails: Record<CommonRegistrationField, { label: string; type: string; placeholder: string; autoComplete: string }> = {
  firstName: { label: 'First Name', type: 'text', placeholder: 'First name', autoComplete: 'given-name' },
  lastName: { label: 'Last Name', type: 'text', placeholder: 'Last name', autoComplete: 'family-name' },
  username: { label: 'Username', type: 'text', placeholder: 'Choose a username', autoComplete: 'username' },
  email: { label: 'Email Address', type: 'email', placeholder: 'name@company.com', autoComplete: 'email' },
  phoneNumber: { label: 'Phone Number', type: 'tel', placeholder: '+91 98765 43210', autoComplete: 'tel' },
  password: { label: 'Password', type: 'password', placeholder: 'At least 8 characters', autoComplete: 'new-password' },
};

const roleFieldLabels: Record<RoleFieldKey, string> = {
  employeeId: 'Employee ID',
  department: 'Department',
  branchLocation: 'Branch Location',
  designation: 'Designation',
  partnerId: 'Partner ID',
  companyName: 'Company Name',
  vehicleNumber: 'Vehicle Number',
  operatingLocation: 'Operating Location',
};

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register, logout, apiStatus } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [role, setRole] = useState<UserRole>('Operations Manager');
  const [roleFields, setRoleFields] = useState<RoleFieldsResponse>(DEFAULT_ROLE_FIELDS);
  const registering = mode === 'register';

  useEffect(() => {
    if (!registering) return undefined;
    let active = true;
    void apiGetRoleFields().then((fields) => { if (active) setRoleFields(fields); });
    return () => { active = false; };
  }, [registering]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const fieldValue = (name: string) => String(form.get(name) ?? '').trim();
    try {
      let authenticatedUser;
      if (registering) {
        if (role === 'Admin') throw new Error('Admin accounts must be created through authorized administrator provisioning.');
        const optionalRoleFields: Partial<Record<RoleFieldKey, string>> = {};
        const activeRoleFields = roleFields.roles[role] ?? DEFAULT_ROLE_FIELDS.roles[role];
        for (const field of activeRoleFields) {
          const value = fieldValue(field);
          if (value) optionalRoleFields[field] = value;
        }
        const payload: RegisterPayload = {
          firstName: fieldValue('firstName'),
          lastName: fieldValue('lastName'),
          username: fieldValue('username'),
          email: fieldValue('email'),
          phoneNumber: fieldValue('phoneNumber'),
          password: String(form.get('password') ?? ''),
          role,
          ...optionalRoleFields,
        };
        authenticatedUser = await register(payload);
      } else {
        authenticatedUser = await login({
          emailOrUsername: fieldValue('emailOrUsername'),
          password: String(form.get('password') ?? ''),
        });
        if (authenticatedUser.role !== role) {
          logout();
          throw new Error(`This account is registered as ${authenticatedUser.role}. Select that role and sign in again.`);
        }
      }
      navigate(ROLE_DASHBOARD_PATHS[authenticatedUser.role], { replace: true });
    } catch (reason) {
      setError(reason instanceof ApiError || reason instanceof Error ? reason.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const passwordInput = (placeholder: string, autoComplete: string, minLength: number) => (
    <label className="field-label">Password
      <span className="auth-input-wrap"><LockKeyhole size={16} />
        <input type={showPassword ? 'text' : 'password'} name="password" placeholder={placeholder} autoComplete={autoComplete} minLength={minLength} required />
        <button type="button" className="show-password" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
      </span>
    </label>
  );

  return (
    <div className="auth-page">
      <section className="auth-brand-panel">
        <Link to="/login" className="auth-brand"><span className="brand-mark"><Activity size={19} strokeWidth={2.2} /></span><span><strong>OPSRESCUE</strong><small>OPERATIONS INTELLIGENCE</small></span></Link>
        <div className="auth-brand-message"><div className="eyebrow">ENTERPRISE OPERATIONS PLATFORM</div><h1>See the signal.<br /><span>Move with certainty.</span></h1><p>One operational view to detect exceptions, coordinate interventions, and protect every shipment.</p></div>
        <div className="auth-brand-foot"><span className="connection-dot" /> SECURE ROLE-BASED OPERATIONS ACCESS</div>
      </section>
      <section className={`auth-form-panel ${registering ? 'auth-form-panel-register' : ''}`}>
        <div className={`auth-form-wrap ${registering ? 'auth-form-wrap-register' : ''}`}>
          <div className="auth-mobile-brand"><span className="brand-mark"><Activity size={18} /></span><strong>OPSRESCUE</strong></div>
          <div className="eyebrow">{registering ? 'CREATE YOUR WORKSPACE ACCESS' : 'SECURE OPERATIONS ACCESS'}</div>
          <h2>{registering ? 'Create your account' : 'Sign in to OpsRescue'}</h2>
          <p className="auth-intro">{registering ? 'Choose your account role and complete the fields for your profile.' : 'Continue to your assigned operations workspace.'}</p>
          <form className={`auth-form ${registering ? 'auth-registration-form' : ''}`} onSubmit={submit}>
            {registering ? (
              <>
                <label className="field-label">Register as
                  <select className="auth-role-select" name="role" value={role} onChange={(event) => setRole(event.target.value as RegistrationRole)}>
                    {REGISTRATION_ROLES.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
                <div className="auth-registration-grid">
                  {roleFields.commonFields.map((field) => {
                    const detail = commonFieldDetails[field];
                    if (!detail) return null;
                    if (field === 'password') return <div key={field}>{passwordInput(detail.placeholder, detail.autoComplete, 8)}</div>;
                    return <label className="field-label" key={field}>{detail.label}
                      <span className="auth-input-wrap">{field === 'email' ? <Mail size={16} /> : field === 'firstName' ? <UserRound size={16} /> : null}
                        <input type={detail.type} name={field} placeholder={detail.placeholder} autoComplete={detail.autoComplete} required />
                      </span>
                    </label>;
                  })}
                  {(roleFields.roles[role] ?? DEFAULT_ROLE_FIELDS.roles[role]).map((field) => (
                    <label className="field-label" key={`${role}-${field}`}>{roleFieldLabels[field]}
                      <span className="auth-input-wrap"><input type="text" name={field} placeholder={roleFieldLabels[field]} autoComplete="off" required /></span>
                    </label>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label className="field-label">Sign in as
                  <select className="auth-role-select" name="role" value={role} onChange={(event) => setRole(event.target.value as UserRole)} required>
                    {USER_ROLES.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
                <label className="field-label">Email or Username<span className="auth-input-wrap"><Mail size={16} /><input type="text" name="emailOrUsername" placeholder="Email or username" autoComplete="username" required /></span></label>
                {passwordInput('Enter your password', 'current-password', 1)}
              </>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary auth-submit" type="submit" disabled={loading}>{loading ? 'Connecting…' : registering ? 'Create account' : 'Sign in'}<ArrowRight size={15} /></button>
          </form>
          <div className="auth-service-note" data-status={apiStatus}>Accounts and roles are verified by the OpsRescue API.</div>
          <div className="auth-switch">{registering ? 'Already have access?' : 'New to OpsRescue?'} <Link to={registering ? '/login' : '/register'}>{registering ? 'Sign in' : 'Create an account'}</Link></div>
          <div className="auth-legal">OpsRescue — Real-Time Enterprise Operations Intelligence | Team Thread Titans.</div>
        </div>
      </section>
    </div>
  );
}
