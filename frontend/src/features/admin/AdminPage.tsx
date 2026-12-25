import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Navigate, useSearchParams } from 'react-router';

import { EmptyState } from '../../shared/components/EmptyState';
import { PageControls } from '../../shared/pagination/PageControls';
import { usePageParam } from '../../shared/pagination/usePageParam';

import { BlockAccountModal } from './BlockAccountModal';
import { CreateAccountModal } from './CreateAccountModal';
import { DeleteAccountModal } from './DeleteAccountModal';
import { SearchBox } from './SearchBox';
import { StatsPanel } from './StatsPanel';
import type { AdminUser, UserSort } from './types';
import { UnblockAccountModal } from './UnblockAccountModal';
import { useUsers } from './useUsers';
import { UsersTable } from './UsersTable';

const SORTS: readonly { value: UserSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name, A to Z' },
  { value: 'name_desc', label: 'Name, Z to A' },
];

/** Anything in the address that is not a known order is the default order. */
function parseSort(value: string | null): UserSort {
  return SORTS.find((sort) => sort.value === value)?.value ?? 'newest';
}

/**
 * The accounts, for an admin: a search, an order, pages and a button that creates an account.
 *
 * The search, the order and the page are in the address (`/admin?search=ann&sort=oldest&page=2`),
 * so a reload and the Back button keep them. A new search or order starts at page 1.
 */
export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, goToPage] = usePageParam();
  const search = searchParams.get('search') ?? '';
  const sort = parseSort(searchParams.get('sort'));
  const { data, error, isPending, isPlaceholderData, refetch } = useUsers({ page, search, sort });
  const [isCreating, setIsCreating] = useState(false);
  // Kept here and not in the row, because a new read of the list can remove the row.
  const [userToBlock, setUserToBlock] = useState<AdminUser | null>(null);
  const [userToUnblock, setUserToUnblock] = useState<AdminUser | null>(null);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);

  /** Change one parameter of the list and go back to page 1. The default has no parameter. */
  const changeList = useCallback(
    (name: 'search' | 'sort', value: string) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete('page');
          if (value === '' || value === 'newest') next.delete(name);
          else next.set(name, value);
          return next;
        },
        // Typing a search must not add one history entry for every pause.
        { replace: name === 'search' },
      );
    },
    [setSearchParams],
  );

  const handleSearch = useCallback(
    (value: string) => {
      changeList('search', value);
    },
    [changeList],
  );

  // A page after the last one is not an error of the backend. Go to the last page.
  if (data !== undefined && !isPlaceholderData) {
    const lastPage = Math.max(data.total_pages, 1);
    if (page > lastPage) {
      const next = new URLSearchParams(searchParams);
      if (lastPage === 1) next.delete('page');
      else next.set('page', String(lastPage));
      return <Navigate to={{ search: next.toString() }} replace />;
    }
  }

  function renderList() {
    if (isPending) {
      return (
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading accounts...</span>
        </Spinner>
      );
    }
    if (data === undefined) {
      return (
        <Alert variant="danger">
          <p>We could not load the accounts: {error?.message ?? 'unknown error'}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      );
    }
    if (data.items.length === 0) {
      return (
        <EmptyState title="No account matches the search.">
          <p>Try a part of an email or of a name.</p>
        </EmptyState>
      );
    }
    return (
      <>
        <p className="text-body-secondary small">Accounts: {data.total}</p>
        <UsersTable
          users={data.items}
          onBlock={setUserToBlock}
          onUnblock={setUserToUnblock}
          onDelete={setUserToDelete}
        />
        <PageControls
          label="Pages of accounts"
          page={data.page}
          totalPages={data.total_pages}
          previousPage={data.previous_page}
          nextPage={data.next_page}
          isLoading={isPlaceholderData}
          onGoToPage={goToPage}
        />
      </>
    );
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="mb-0">Admin</h1>
        <Button
          className="d-inline-flex align-items-center gap-1"
          onClick={() => {
            setIsCreating(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          New account
        </Button>
      </div>
      <StatsPanel />
      <Row className="g-2 mb-3">
        <Col xs={12} sm>
          <SearchBox value={search} onSearch={handleSearch} />
        </Col>
        <Col xs={12} sm="auto">
          <Form.Select
            aria-label="Sort the accounts"
            value={sort}
            onChange={(event) => {
              changeList('sort', event.target.value);
            }}
          >
            {SORTS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Form.Select>
        </Col>
      </Row>
      {renderList()}
      {userToBlock !== null && (
        <BlockAccountModal
          user={userToBlock}
          onClose={() => {
            setUserToBlock(null);
          }}
        />
      )}
      {userToUnblock !== null && (
        <UnblockAccountModal
          user={userToUnblock}
          onClose={() => {
            setUserToUnblock(null);
          }}
        />
      )}
      {userToDelete !== null && (
        <DeleteAccountModal
          user={userToDelete}
          onClose={() => {
            setUserToDelete(null);
          }}
        />
      )}
      {isCreating && (
        <CreateAccountModal
          onClose={() => {
            setIsCreating(false);
          }}
          // The new account is the newest, so the plain list shows it first.
          onCreated={() => {
            setSearchParams({});
          }}
        />
      )}
    </>
  );
}
