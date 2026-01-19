/**
 * Promote a specific user to ADMIN in the database.
 *
 * Usage (PowerShell):
 *   $env:DATABASE_URL="postgresql://..."; node scripts/promote-user-to-admin.js
 *
 * Safety:
 * - Targets by BOTH id and email.
 * - Only updates if the user exists.
 */
const { neon } = require("@neondatabase/serverless");
 
const TARGET = {
  id: "d413d8f6-f44a-4cca-96c2-cc8e4a25559b",
  email: "najeebiddrisu79@gmail.com",
};
 
function getDbUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }
  return url;
}
 
async function main() {
  const sql = neon(getDbUrl());
 
  const existing = await sql`
    SELECT id, email, role
    FROM users
    WHERE id::text = ${TARGET.id} AND LOWER(email) = ${TARGET.email.toLowerCase()}
    LIMIT 1
  `;
 
  if (!existing || existing.length === 0) {
    throw new Error(
      `User not found for id=${TARGET.id} email=${TARGET.email}.`
    );
  }
 
  const updated = await sql`
    UPDATE users
    SET role = 'ADMIN'
    WHERE id::text = ${TARGET.id} AND LOWER(email) = ${TARGET.email.toLowerCase()}
    RETURNING id, email, role
  `;
 
  console.log("Updated user role:", updated[0]);
}
 
main().catch((err) => {
  console.error(err);
  process.exit(1);
});

