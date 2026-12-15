import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router';
import { refreshSession } from '../../app/api';
import { Face } from '../../components/Logo';
import { Button, ButtonLink, Field, FormError, PageLoader } from '../../components/ui';
import { getErrorMessage, setFormErrors } from '../../lib/errors';
import { useTitle } from '../../lib/hooks';
import {
  useForgotPasswordMutation,
  useLoginMutation,
  useProvidersQuery,
  useRegisterMutation,
  useResetPasswordMutation,
  useVerifyEmailMutation,
} from './authApi';
import { selectIsReady } from './authSlice';
import { getNextPath } from './guards';

const AuthCard = ({ title, intro, children }) => {
  useTitle(title);
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-marigold lg:block" aria-hidden="true">
        <Face className="absolute -bottom-16 -left-10 h-[85%] text-saffron" />
        <p className="display absolute top-16 right-12 text-right text-5xl">Arre,<br />come on in</p>
      </div>
      <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
        <h1 className="display text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 text-muted">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
};

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.2-2.1 3.5-5.1 3.5-8.6Z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4.1-3.1Z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4.1 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
  </svg>
);
const XIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor" aria-hidden="true">
    <path d="M18.2 2.3h3.3l-7.2 8.2 8.5 11.3h-6.7l-5.2-6.9-6 6.9H1.6l7.7-8.9L1.2 2.3H8l4.7 6.2 5.5-6.2Zm-1.2 17.5h1.8L7.1 4.1H5.1L17 19.8Z" />
  </svg>
);
const PROVIDERS = { google: { name: 'Google', Icon: GoogleIcon }, x: { name: 'X', Icon: XIcon } };

const SocialLogin = ({ next }) => {
  const { data } = useProvidersQuery();
  if (!data?.providers.length) return null;
  return (
    <>
      <div className="grid gap-3">
        {data.providers.map((provider) => {
          const { name, Icon } = PROVIDERS[provider];
          return (
            <a key={provider} href={`/api/v1/auth/oauth/${provider}?redirect=${encodeURIComponent(next)}`} className="flex h-11 items-center justify-center gap-3 rounded-md border border-ink/25 font-semibold hover:border-ink">
              <Icon /> Continue with {name}
            </a>
          );
        })}
      </div>
      <p className="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or with your email</p>
    </>
  );
};

const inlineLink = 'rounded-sm font-semibold underline underline-offset-4';
const passwordRule = { required: 'Enter a password', minLength: { value: 8, message: 'Use at least 8 characters' } };

export const LoginPage = () => {
  const [params] = useSearchParams();
  const [login] = useLoginMutation();
  const { register, handleSubmit, setError, formState } = useForm();
  const submit = (values) => login(values).unwrap().catch((error) => setFormErrors(error, setError));
  const socialError = params.get('error') && { message: params.get('error').slice(0, 200) };

  return (
    <AuthCard title="Log in" intro={<>New here? <Link to={`/register?${params}`} className={inlineLink}>Create an account</Link></>}>
      {!formState.isSubmitted && socialError && <div className="mb-6"><FormError error={socialError} /></div>}
      <SocialLogin next={getNextPath(params)} />
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <Field label="Email" type="email" autoComplete="email" error={formState.errors.email} {...register('email', { required: 'Enter your email' })} />
        <Field label="Password" type="password" autoComplete="current-password" error={formState.errors.password} {...register('password', { required: 'Enter your password' })} />
        <FormError error={formState.errors.root} />
        <Button type="submit" loading={formState.isSubmitting}>Log in</Button>
        <Link to="/forgot-password" className={`${inlineLink} justify-self-center text-sm`}>Forgot your password?</Link>
      </form>
    </AuthCard>
  );
};

export const RegisterPage = () => {
  const [params] = useSearchParams();
  const [createAccount] = useRegisterMutation();
  const { register, handleSubmit, setError, formState } = useForm();
  const submit = (values) => createAccount(values).unwrap().catch((error) => setFormErrors(error, setError));

  return (
    <AuthCard title="Create an account" intro={<>Already have one? <Link to={`/login?${params}`} className={inlineLink}>Log in</Link></>}>
      <SocialLogin next={getNextPath(params)} />
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" autoComplete="given-name" error={formState.errors.firstName} {...register('firstName', { required: 'Enter your name' })} />
          <Field label="Last name" optional autoComplete="family-name" error={formState.errors.lastName} {...register('lastName')} />
        </div>
        <Field label="Email" type="email" autoComplete="email" error={formState.errors.email} {...register('email', { required: 'Enter your email' })} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" error={formState.errors.password} {...register('password', passwordRule)} />
        <FormError error={formState.errors.root} />
        <Button type="submit" loading={formState.isSubmitting}>Create account</Button>
      </form>
    </AuthCard>
  );
};

export const ForgotPasswordPage = () => {
  const [requestReset] = useForgotPasswordMutation();
  const { register, handleSubmit, setError, formState, getValues } = useForm();
  const submit = (values) => requestReset(values).unwrap().catch((error) => setFormErrors(error, setError));

  if (formState.isSubmitSuccessful) {
    return <AuthCard title="Check your inbox" intro={`If ${getValues('email')} has an account, a link to choose a new password is on its way. It works for one hour.`}><ButtonLink to="/login" look="dark">Back to log in</ButtonLink></AuthCard>;
  }
  return (
    <AuthCard title="Forgot your password?" intro="Enter your email and we will send you a link to choose a new one.">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <Field label="Email" type="email" autoComplete="email" error={formState.errors.email} {...register('email', { required: 'Enter your email' })} />
        <FormError error={formState.errors.root} />
        <Button type="submit" loading={formState.isSubmitting}>Send the link</Button>
      </form>
    </AuthCard>
  );
};

export const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const [resetPassword] = useResetPasswordMutation();
  const { register, handleSubmit, setError, formState } = useForm();
  const submit = ({ password }) => resetPassword({ token: params.get('token') ?? '', password }).unwrap().catch((error) => setFormErrors(error, setError));

  if (formState.isSubmitSuccessful) {
    return <AuthCard title="Password changed" intro="You were logged out on all devices. Log in with your new password."><ButtonLink to="/login" look="dark">Log in</ButtonLink></AuthCard>;
  }
  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" error={formState.errors.password} {...register('password', passwordRule)} />
        <FormError error={formState.errors.root ?? (formState.errors.token && { message: 'This link does not work. Please request a new one.' })} />
        <Button type="submit" loading={formState.isSubmitting}>Save password</Button>
      </form>
    </AuthCard>
  );
};

export const VerifyEmailPage = () => {
  const [params] = useSearchParams();
  const dispatch = useDispatch();
  const isReady = useSelector(selectIsReady);
  const [verifyEmail, { isSuccess, error }] = useVerifyEmailMutation();
  const started = useRef(false); // The link works only once

  useEffect(() => {
    if (!isReady || started.current) return;
    started.current = true;
    verifyEmail({ token: params.get('token') ?? '' }).unwrap().then(() => dispatch(refreshSession())).catch(() => {});
  }, [isReady, verifyEmail, params, dispatch]);

  if (isSuccess) return <AuthCard title="Your email is confirmed" intro="Thank you. News about your orders will reach you there."><ButtonLink to="/">Start shopping</ButtonLink></AuthCard>;
  if (error) return <AuthCard title="This link did not work" intro={`${getErrorMessage(error)} You can request a new link in your profile.`}><ButtonLink to="/account" look="dark">Go to your profile</ButtonLink></AuthCard>;
  return <PageLoader />;
};
