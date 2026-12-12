// Ed25519 public key used to verify license keys.
//
// This is the PUBLIC half — it is safe to ship. The matching private key lives
// only with the vendor (tools/license/keys/license-private.pem, gitignored, and
// tools/ is excluded from the Docker image). Without it, no one can mint a key
// this build will accept.
//
// Replace this constant only if you regenerate the keypair — doing so
// invalidates every license already issued.

export const LICENSE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEApMv1+sn9kRLvBeXF5qZn5d92WaxwTkHO7+u0hck5zIA=
-----END PUBLIC KEY-----
`;
