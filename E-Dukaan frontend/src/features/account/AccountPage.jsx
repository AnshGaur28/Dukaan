import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Button, ConfirmModal, Field, FormError, Modal } from '../../components/ui';
import { getErrorMessage, setFormErrors } from '../../lib/errors';
import { useTitle } from '../../lib/hooks';
import {
  useAddressesQuery,
  useChangePasswordMutation,
  useHasPasswordQuery,
  useRemoveAddressMutation,
  useResendVerificationMutation,
  useUpdateProfileMutation,
} from '../auth/authApi';
import { selectUser } from '../auth/authSlice';
import { AddressText } from '../orders/OrderParts';
import { AddressForm } from './AddressForm';

const Section = ({ title, children }) => (
  <section className="grid gap-5 border-t border-line py-8 md:grid-cols-[14rem_1fr]">
    <h2 className="text-xl font-bold">{title}</h2>
    <div className="max-w-2xl">{children}</div>
  </section>
);

const ProfileForm = ({ user }) => {
  const [updateProfile] = useUpdateProfileMutation();
  const [resend, resending] = useResendVerificationMutation();
  const { register, handleSubmit, setError, reset, formState } = useForm({ defaultValues: { firstName: user.firstName, lastName: user.lastName, email: user.email ?? '' } });

  const submit = async ({ email, ...names }) => {
    try {
      await updateProfile({ ...names, ...(email && !user.email && { email }) }).unwrap();
      reset({ email, ...names });
      toast.success(email && !user.email ? 'Saved. We sent you a link to confirm your email.' : 'Saved');
    } catch (error) {
      setFormErrors(error, setError);
    }
  };
  const sendLink = () => resend().unwrap().then(() => toast.success('We sent you a new link'), (error) => toast.error(getErrorMessage(error)));

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="First name" autoComplete="given-name" error={formState.errors.firstName} {...register('firstName', { required: 'Enter your name' })} />
      <Field label="Last name" optional autoComplete="family-name" error={formState.errors.lastName} {...register('lastName')} />
      <div className="sm:col-span-2">
        <Field label="Email" type="email" autoComplete="email" readOnly={Boolean(user.email)} hint={user.email ? undefined : 'Add an email to get news about your orders'} error={formState.errors.email} {...register('email')} />
        {user.email && !user.emailVerified && (
          <p className="mt-2 text-sm">This email is not confirmed yet. <button type="button" onClick={sendLink} disabled={resending.isLoading} className="rounded-sm font-semibold underline underline-offset-4">Send a new link</button></p>
        )}
      </div>
      <div className="sm:col-span-2"><FormError error={formState.errors.root} /></div>
      <Button type="submit" look="dark" className="justify-self-start" loading={formState.isSubmitting} disabled={!formState.isDirty}>Save changes</Button>
    </form>
  );
};

const Addresses = () => {
  const { data: addresses = [] } = useAddressesQuery();
  const [removeAddress, removing] = useRemoveAddressMutation();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const remove = async () => {
    try {
      await removeAddress(deleting._id).unwrap();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setDeleting(null);
  };

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {addresses.map((address) => (
          <li key={address._id} className="flex flex-col justify-between gap-3 rounded-lg border border-line p-4">
            <AddressText address={address} />
            <div className="-ml-3 flex">
              <Button look="quiet" size="sm" onClick={() => setEditing(address)}>Edit</Button>
              <Button look="quiet" size="sm" onClick={() => setDeleting(address)}>Remove</Button>
            </div>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => setEditing({})} className="flex h-full min-h-28 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-ink/40 font-semibold hover:border-ink"><Plus className="size-5" aria-hidden="true" /> New address</button>
        </li>
      </ul>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?._id ? 'Edit address' : 'New address'}>
        <AddressForm address={editing} onSaved={() => setEditing(null)} />
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={remove} loading={removing.isLoading} title="Remove this address?" confirm="Remove">
        Orders that are already on their way are not affected.
      </ConfirmModal>
    </>
  );
};

const PasswordForm = () => {
  const { data: hasPassword } = useHasPasswordQuery();
  const [changePassword] = useChangePasswordMutation();
  const { register, handleSubmit, setError, reset, formState } = useForm();
  const submit = async ({ currentPassword, newPassword }) => {
    try {
      await changePassword({ newPassword, ...(hasPassword && { currentPassword }) }).unwrap();
      reset();
      toast.success('Password saved. Your other devices were logged out.');
    } catch (error) {
      setFormErrors(error, setError);
    }
  };
  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5 sm:grid-cols-2">
      {hasPassword && <Field label="Current password" type="password" autoComplete="current-password" error={formState.errors.currentPassword} {...register('currentPassword', { required: 'Enter your current password' })} />}
      <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" error={formState.errors.newPassword} {...register('newPassword', { required: 'Enter a new password', minLength: { value: 8, message: 'Use at least 8 characters' } })} />
      <div className="sm:col-span-2"><FormError error={formState.errors.root} /></div>
      <Button type="submit" look="dark" className="justify-self-start" loading={formState.isSubmitting}>{hasPassword ? 'Change password' : 'Set password'}</Button>
    </form>
  );
};

const AccountPage = () => {
  useTitle('Your account');
  const user = useSelector(selectUser);
  return (
    <div className="page py-8 sm:py-10">
      <h1 className="display mb-8 text-3xl sm:text-4xl">Namaste, {user.firstName}</h1>
      <Section title="Profile"><ProfileForm user={user} /></Section>
      <Section title="Addresses"><Addresses /></Section>
      <Section title="Password"><PasswordForm /></Section>
    </div>
  );
};

export default AccountPage;
