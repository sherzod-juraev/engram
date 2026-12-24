import { Badge, Table } from 'react-bootstrap';

import { ActionsMenu } from '../../shared/components/ActionsMenu';

import type { AdminUser } from './types';

interface UsersTableProps {
  users: AdminUser[];
  onDelete: (user: AdminUser) => void;
}

/**
 * The accounts of one page. On a narrow screen the table scrolls sideways. An admin account has no
 * menu of actions, because it cannot be deleted.
 */
export function UsersTable({ users, onDelete }: UsersTableProps) {
  return (
    <Table responsive hover className="align-middle text-nowrap">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Email</th>
          <th scope="col">Registered</th>
          <th scope="col">
            <span className="visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {users.map((user) => {
          const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
          return (
            <tr key={user.id}>
              <td>
                {name === '' ? <span className="text-body-secondary">No name</span> : name}
                {user.is_admin && <Badge className="ms-2">Admin</Badge>}
              </td>
              <td>{user.email}</td>
              <td>{new Date(user.created_at).toLocaleDateString()}</td>
              <td className="text-end">
                {!user.is_admin && (
                  <ActionsMenu
                    name={user.email}
                    onDelete={() => {
                      onDelete(user);
                    }}
                  />
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
