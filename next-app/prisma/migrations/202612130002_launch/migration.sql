CREATE TABLE workspace_day (
  owner text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  PRIMARY KEY(owner,day)
);
CREATE TABLE support_request (
  id serial PRIMARY KEY,
  created timestamptz NOT NULL DEFAULT now(),
  email text NOT NULL,
  message text NOT NULL
);
