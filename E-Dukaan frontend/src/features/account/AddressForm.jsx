import { useForm } from 'react-hook-form';
import { Button, Field, FormError } from '../../components/ui';
import { setFormErrors } from '../../lib/errors';
import { useSaveAddressMutation } from '../auth/authApi';

const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const AddressForm = ({ address, onSaved, onCancel }) => {
  const [saveAddress] = useSaveAddressMutation();
  const { register, handleSubmit, setError, formState } = useForm({ defaultValues: address });
  const { errors } = formState;
  const submit = (values) => saveAddress(values).unwrap().then(onSaved).catch((error) => setFormErrors(error, setError));
  const states = address?.state && !STATES.includes(address.state) ? [address.state, ...STATES] : STATES;

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="First name" autoComplete="given-name" error={errors.firstname} {...register('firstname', { required: 'Enter the first name' })} />
      <Field label="Last name" autoComplete="family-name" error={errors.lastname} {...register('lastname', { required: 'Enter the last name' })} />
      <Field label="House, street and area" autoComplete="street-address" className="sm:col-span-2" error={errors.address} {...register('address', { required: 'Enter the address' })} />
      <Field label="City" autoComplete="address-level2" error={errors.city} {...register('city', { required: 'Enter the city' })} />
      <Field label="PIN code" inputMode="numeric" autoComplete="postal-code" error={errors.postalcode} {...register('postalcode', { required: 'Enter the PIN code', pattern: { value: /^[1-9][0-9]{5}$/, message: 'A PIN code has 6 digits' } })} />
      <Field as="select" label="State" autoComplete="address-level1" error={errors.state} {...register('state', { required: 'Choose the state' })}>
        <option value="">Choose</option>
        {states.map((state) => <option key={state}>{state}</option>)}
      </Field>
      <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" error={errors.phone_no} {...register('phone_no', { required: 'Enter the mobile number', pattern: { value: /^[6-9][0-9]{9}$/, message: 'Enter the 10 digits without +91' } })} />
      <div className="sm:col-span-2"><FormError error={errors.root} /></div>
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" look="dark" loading={formState.isSubmitting}>Save address</Button>
        {onCancel && <Button look="quiet" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
};
