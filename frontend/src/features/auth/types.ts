/** What the form sends: an email and a password. */
export interface Credentials {
  email: string;
  password: string;
}

/** The answer of POST /auth/register and GET /users/me. */
export interface UserRead {
  id: string;
  email: string;
}

/** The answer of POST /auth/login. */
export interface TokenRead {
  access_token: string;
  token_type: string;
}
