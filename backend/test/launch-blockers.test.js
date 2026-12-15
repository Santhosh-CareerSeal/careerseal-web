// Checks for the launch-blocker fixes. Run from backend/: npm test
// Uses Node's built-in test runner. Prisma, Express and the other libraries are
// replaced with small fakes, so no database or network is touched.
const { test } = require('node:test')
const assert = require('node:assert')
const Module = require('node:module')
const path = require('node:path')
const crypto = require('node:crypto')

process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex')
process.env.JWT_SECRET = 'test-secret'

// ---- fakes ----------------------------------------------------------------
const calls = []
let db = {}
const delegate = (model) => new Proxy({}, {
  get: (_, op) => async (args) => {
    calls.push({ model, op, args })
    const handler = db[model] && db[model][op]
    return handler ? handler(args) : (op === 'findMany' ? [] : null)
  }
})
class PrismaClient {
  constructor() { return new Proxy({}, { get: (_, m) => (m === '$disconnect' ? async () => {} : delegate(m)) }) }
}
const Router = () => {
  const r = { stack: [] }
  for (const verb of ['get', 'post', 'put', 'patch', 'delete', 'use']) r[verb] = (...a) => { r.stack.push([verb, ...a]); return r }
  return r
}
const fakes = {
  '@prisma/client': { PrismaClient },
  express: Object.assign(() => ({}), { Router }),
  jsonwebtoken: { sign: (payload) => 'TOKEN:' + JSON.stringify(payload), verify: () => ({}) },
  bcryptjs: { hash: async () => 'hash', compare: async () => true },
  'google-auth-library': { OAuth2Client: class {} },
  dotenv: { config() {} },
  'express-rate-limit': () => (req, res, next) => next(),
}
const realLoad = Module._load
Module._load = function (request) {
  if (fakes[request]) return fakes[request]
  if (request.endsWith('services/emailService')) return new Proxy({}, { get: () => async () => true })
  return realLoad.apply(this, arguments)
}
const load = (p) => require(path.join(__dirname, '..', p))
const mkRes = () => { const r = { code: 200 }; r.status = (c) => { r.code = c; return r }; r.json = (b) => { r.body = b; return r }; return r }
const reset = (newDb) => { db = newDb; calls.length = 0 }

const { encrypt, decrypt } = load('utils/encryption')
const PRIVATE_FIELDS = ['contactNumber', 'address', 'dateOfBirth', 'pincode', 'legalFullName', 'panNumber', 'pfAccountNumber', 'aadhaarNumber', 'passportNumber']

// ---- 1. admin sign-up -------------------------------------------------------
test('sign-up rejects admin, college and unknown roles', async () => {
  const auth = load('controllers/authController')
  for (const role of ['admin', 'college', 'superadmin']) {
    reset({ user: { findUnique: async () => null, create: async (a) => ({ id: 1, ...a.data }) } })
    const res = mkRes()
    await auth.initiateSignup({ body: { name: 'A', email: 'a@gmail.com', password: 'secret1', role } }, res)
    assert.strictEqual(res.code, 400, role)
    assert.ok(!calls.some((c) => c.op === 'create'), `no account created for ${role}`)
  }
})

test('sign-up still creates students (default) and companies', async () => {
  const auth = load('controllers/authController')
  reset({ user: { findUnique: async () => null, create: async (a) => ({ id: 1, ...a.data }) } })
  let res = mkRes()
  await auth.initiateSignup({ body: { name: 'A', email: 'a@gmail.com', password: 'secret1', mobile: '9876543210' } }, res)
  assert.strictEqual(res.code, 201)
  let data = calls.find((c) => c.op === 'create').args.data
  assert.strictEqual(data.role, 'student')
  assert.notStrictEqual(data.student.create.contactNumber, '9876543210', 'phone is not stored in plain text')
  assert.strictEqual(decrypt(data.student.create.contactNumber), '9876543210')

  reset({ user: { findUnique: async () => null, create: async (a) => ({ id: 2, ...a.data }) } })
  res = mkRes()
  await auth.initiateSignup({ body: { name: 'B', email: 'b@gmail.com', password: 'secret1', role: 'company', companyName: 'Acme' } }, res)
  data = calls.find((c) => c.op === 'create').args.data
  assert.strictEqual(data.role, 'company')
  assert.ok(data.company && !data.student)
})

test('Google sign-in rejects an admin role for new accounts', async () => {
  const auth = load('controllers/authController')
  global.fetch = async () => ({ json: async () => ({ email: 'g@gmail.com', name: 'G' }) })
  reset({ user: { findUnique: async () => null, create: async (a) => ({ id: 3, ...a.data }) } })
  const res = mkRes()
  await auth.googleAuth({ body: { credential: 'x', role: 'admin' } }, res)
  assert.strictEqual(res.code, 400)
  assert.ok(!calls.some((c) => c.op === 'create'))
})

test('normal login gives a staff admin a staff token, not super', async () => {
  const auth = load('controllers/authController')
  reset({ user: { findUnique: async () => ({ id: 5, role: 'admin', adminRole: 'staff', passwordHash: 'hash', isActive: true }) } })
  const res = mkRes()
  await auth.login({ body: { email: 'staff@gmail.com', password: 'p' } }, res)
  assert.match(res.body.token, /"adminRole":"staff"/)
})

// ---- 2. student data and roles ---------------------------------------------
test('company routes require a company account', () => {
  const { requireRole } = load('middleware/roleMiddleware')
  let passed = false
  const res = mkRes()
  requireRole('company')({ user: { role: 'student' } }, res, () => { passed = true })
  assert.strictEqual(res.code, 403)
  assert.ok(!passed)
  requireRole('company')({ user: { role: 'company' } }, mkRes(), () => { passed = true })
  assert.ok(passed)
  const routes = load('routes/companyRoutes')
  assert.strictEqual(routes.stack[0][0], 'use', 'role check runs before every company route')
})

test('companies never receive private student fields', async () => {
  const company = load('controllers/companyController')
  const checkSelect = (select, where) => {
    assert.ok(select && typeof select === 'object', `${where}: uses a field list`)
    for (const f of PRIVATE_FIELDS) assert.ok(!select[f], `${where}: leaks ${f}`)
  }
  const walk = (obj, where) => {
    if (!obj || typeof obj !== 'object') return
    if (obj.student !== undefined) {
      assert.notStrictEqual(obj.student, true, `${where}: whole student record`)
      checkSelect(obj.student.select, where)
    }
    for (const v of Object.values(obj)) walk(v, where)
  }
  for (const fn of ['searchTalent', 'getCandidates', 'getMyJobs', 'getDashboardStats', 'getAnalytics']) {
    reset({ company: { findUnique: async () => ({ id: 3 }) } })
    const res = mkRes()
    await company[fn]({ user: { userId: 9, role: 'company' }, query: {} }, res)
    assert.notStrictEqual(res.code, 500, fn)
    for (const c of calls) {
      if (c.model === 'student') { assert.ok(!c.args.include, fn); checkSelect(c.args.select, fn) }
      walk(c.args, fn)
    }
  }
})

test('application status must be a known value and the job must be yours', async () => {
  const company = load('controllers/companyController')
  reset({ company: { findUnique: async () => ({ id: 3 }) }, application: { findFirst: async () => null } })
  let res = mkRes()
  await company.updateApplicationStatus({ user: { userId: 9 }, params: { applicationId: '1' }, body: { status: 'anything' } }, res)
  assert.strictEqual(res.code, 400)
  res = mkRes()
  await company.updateApplicationStatus({ user: { userId: 9 }, params: { applicationId: '1' }, body: { status: 'shortlisted' } }, res)
  assert.strictEqual(res.code, 404, 'application on another company\'s job is not found')
})

test('old unchecked application and job routes are gone', () => {
  const sig = (r) => r.stack.map((s) => `${s[0]} ${s[1]}`)
  assert.deepStrictEqual(sig(load('routes/applicationRoutes')), ['post /', 'get /my'])
  assert.deepStrictEqual(sig(load('routes/jobRoutes')), ['get /'])
})

// ---- 3. phone encryption and ID numbers -------------------------------------
test('profile save encrypts the phone and ignores ID numbers', async () => {
  const profile = load('controllers/profileController')
  reset({ student: { upsert: async (a) => ({ id: 1, ...a.update }) }, user: { update: async () => ({ name: 'N' }) } })
  const res = mkRes()
  await profile.completeProfile({ user: { userId: 1 }, body: {
    contactNumber: '9876543210', aadhaarNumber: '234123412346', passportNumber: 'A1234567', pfAccountNumber: 'PF1', panNumber: 'ABCDE1234F'
  } }, res)
  const args = calls.find((c) => c.op === 'upsert').args
  for (const part of ['update', 'create']) {
    for (const f of ['aadhaarNumber', 'passportNumber', 'pfAccountNumber', 'panNumber']) assert.ok(!(f in args[part]), `${part} writes ${f}`)
    assert.notStrictEqual(args[part].contactNumber, '9876543210')
    assert.strictEqual(decrypt(args[part].contactNumber), '9876543210')
  }
  assert.strictEqual(res.body.student.contactNumber, '9876543210', 'student sees their own number')
})

test('published GRID snapshot leaves out ID numbers', async () => {
  const profile = load('controllers/profileController')
  reset({
    student: { findUnique: async () => ({ id: 1, gridUpdatesThisMonth: 0, city: 'Hyderabad', aadhaarNumber: 'a', panNumber: 'p', pfAccountNumber: 'f', passportNumber: 'x' }) },
    user: { findUnique: async () => ({ emailVerified: true }) }
  })
  await profile.moveToGrid({ user: { userId: 1 } }, mkRes())
  const snap = calls.find((c) => c.model === 'student' && c.op === 'update').args.data.publishedProfile
  assert.strictEqual(snap.city, 'Hyderabad')
  for (const f of ['aadhaarNumber', 'panNumber', 'pfAccountNumber', 'passportNumber']) assert.ok(!(f in snap), f)
})

test('GRID card shows the student their own phone, decrypted', async () => {
  const grid = load('controllers/gridController')
  reset({ user: { findUnique: async () => ({ name: 'N', email: 'e', student: { gridNumber: 'G1', gridPublished: true, publishedProfile: { contactNumber: encrypt('9876543210') } } }) } })
  const res = mkRes()
  await grid.getGridCard({ user: { userId: 1 } }, res)
  assert.strictEqual(res.body.published.contactNumber, '9876543210')
})

test('duplicate phone check still works with encrypted numbers', async () => {
  const fraud = load('utils/fraudDetection')
  reset({
    student: { findMany: async () => [{ id: 2, contactNumber: encrypt('+91 98765 43210') }] },
    fraudFlag: { findFirst: async () => null, create: async () => ({}) }
  })
  await fraud.checkStudentProfile({ id: 1, contactNumber: encrypt('9876543210') })
  assert.ok(calls.some((c) => c.model === 'fraudFlag' && c.op === 'create' && c.args.data.flagType === 'duplicate_phone'))
})
