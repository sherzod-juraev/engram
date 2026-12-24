import { Badge, Table } from 'react-bootstrap';

import type { AdminUser } from './types';

/** The accounts of one page. On a narrow screen the table scrolls sideways. */
export function UsersTable({ users }: { users: AdminUser[] }) {
  return (
    <Table responsive hover className="align-middle text-nowrap">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Email</th>
          <th scope="col">Registered</th>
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
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
