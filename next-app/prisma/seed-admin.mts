// Creates or promotes the admin account. Run from next-app:
//   node --env-file=.env.local node_modules/tsx/dist/cli.mjs prisma/seed-admin.mts
// Reads ADMIN_EMAIL (required), ADMIN_NAME and ADMIN_PASSWORD. Without ADMIN_PASSWORD it generates
// one and saves it to .env.local, so the password is never printed.
import { appendFileSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { encodePassword } from '../lib/auth'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Error('Set ADMIN_EMAIL to a valid address.')
const name = process.env.ADMIN_NAME?.trim() || 'Admin'
let password = process.env.ADMIN_PASSWORD || ''
const generated = !password
if (generated) password = randomBytes(18).toString('base64url')
if (password.length < 8 || password.length > 128) throw Error('ADMIN_PASSWORD must be 8 to 128 characters.')
if (password.length < 12) console.warn('Warning: ADMIN_PASSWORD is under 12 characters. Change it before going live.')

const db = new PrismaClient()
const hash = await encodePassword(password)
const user = await db.$transaction(async tx => {
  const existing = await tx.user.findUnique({ where: { email } })
  const user = existing
    ? await tx.user.update({ where: { email }, data: { emailVerified: true } })
    : await tx.user.create({ data: { id: randomUUID(), email, name, emailVerified: true } })
  // Raw SQL so this works even before the Prisma client is regenerated with the role column.
  await tx.$executeRaw`UPDATE "user" SET "role" = 'admin' WHERE "id" = ${user.id}`
  // Only set a password for a new account, or when one was given explicitly.
  const account = await tx.account.findUnique({ where: { providerId_accountId: { providerId: 'credential', accountId: user.id } } })
  if (!account) await tx.account.create({ data: { id: randomUUID(), userId: user.id, accountId: user.id, providerId: 'credential', password: hash } })
  else if (!generated) await tx.account.update({ where: { id: account.id }, data: { password: hash } })
  return { ...user, created: !existing, passwordSet: !account || !generated }
})
if (generated && user.passwordSet) appendFileSync('.env.local', '\nADMIN_EMAIL=' + email + '\nADMIN_PASSWORD=' + password + '\n')
console.log((user.created ? 'Created' : 'Promoted') + ' admin ' + email +
  (user.passwordSet ? (generated ? ' · password saved to .env.local as ADMIN_PASSWORD' : ' · password set from ADMIN_PASSWORD') : ' · existing password kept'))
await db.$disconnect()
