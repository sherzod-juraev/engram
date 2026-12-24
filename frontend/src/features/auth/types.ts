/** What the form sends: an email and a password. */
export interface Credentials {
  email: string;
  password: string;
}

/** What registration sends: the credentials and the version of the terms that the user accepted. */
export interface Registration extends Credentials {
  terms_version: string;
}

/** The answer of GET /auth/registration. */
export interface RegistrationRead {
  open: boolean;
}

/** The answer of POST /auth/register and GET /users/me. */
export interface UserRead {
  id: string;
  email: string;
  /** Null until the user gives a name. */
  first_name: string | null;
  last_name: string | null;
  is_admin: boolean;
}

/** The answer of POST /auth/login. */
export interface TokenRead {
  access_token: string;
  token_type: string;
}
