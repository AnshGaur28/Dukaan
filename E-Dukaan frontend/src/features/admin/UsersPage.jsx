import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Button, Modal, Select } from '../../components/ui';
import { getErrorMessage } from '../../lib/errors';
import { formatDate } from '../../lib/format';
import { selectUser } from '../auth/authSlice';
import { useUpdateUserMutation, useUsersQuery } from './adminApi';
import { AdminHeader, ListTable, SearchBox, useListParams } from './parts';

const getQuestion = ({ user, changes }) => {
  if (changes.Role === 'Admin') return [`Make ${user.firstName} an admin?`, 'Admins see all orders and customers, and can change products.', 'Make admin'];
  if (changes.Role) return [`Remove admin access from ${user.firstName}?`, 'They keep their account and their orders.', 'Remove access'];
  if (changes.disabled) return [`Block ${user.firstName}?`, 'They are logged out everywhere and cannot log in again. You can undo this.', 'Block'];
  return [`Unblock ${user.firstName}?`, 'They can log in again.', 'Unblock'];
};

const UsersPage = () => {
  const me = useSelector(selectUser);
  const [params, setParam] = useListParams();
  const query = useUsersQuery(params);
  const [updateUser, { isLoading }] = useUpdateUserMutation();
  const [pending, setPending] = useState(null);
  const [title, text, confirm] = pending ? getQuestion(pending) : [];

  const save = async () => {
    try {
      await updateUser({ id: pending.user._id, ...pending.changes }).unwrap();
      toast.success('Saved');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    setPending(null);
  };

  return (
    <>
      <AdminHeader title="Customers">
        <SearchBox value={params.search} onChange={(value) => setParam('search', value)} placeholder="Search name or email" />
        <Select label="Role" value={params.role ?? ''} onChange={(event) => setParam('role', event.target.value)}><option value="">Everyone</option><option value="Customer">Customers</option><option value="Admin">Admins</option></Select>
      </AdminHeader>
      <ListTable query={query} columns={['Name', 'Email', 'Since', 'Role', '']} empty="Nobody found." onPage={(page) => setParam('page', String(page))}>
        {(user) => (
          <tr key={user._id}>
            <td className="font-semibold whitespace-nowrap">{user.firstName} {user.lastName} {user.disabled && <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand-deep">Blocked</span>}</td>
            <td>{user.email ?? <span className="text-muted">None (signed up with X)</span>}</td>
            <td className="whitespace-nowrap">{formatDate(user.createdAt)}</td>
            <td>{user.Role}</td>
            <td className="text-right whitespace-nowrap">
              {user._id === me.id ? <span className="text-muted">This is you</span> : (
                <>
                  <Button look="quiet" size="sm" onClick={() => setPending({ user, changes: { Role: user.Role === 'Admin' ? 'Customer' : 'Admin' } })}>{user.Role === 'Admin' ? 'Remove admin' : 'Make admin'}</Button>
                  <Button look="quiet" size="sm" onClick={() => setPending({ user, changes: { disabled: !user.disabled } })}>{user.disabled ? 'Unblock' : 'Block'}</Button>
                </>
              )}
            </td>
          </tr>
        )}
      </ListTable>
      <Modal open={Boolean(pending)} onClose={() => setPending(null)} title={title}>
        <p className="text-muted">{text}</p>
        <div className="mt-6 flex justify-end gap-3"><Button look="outline" onClick={() => setPending(null)}>Go back</Button><Button loading={isLoading} onClick={save}>{confirm}</Button></div>
      </Modal>
    </>
  );
};

export default UsersPage;
