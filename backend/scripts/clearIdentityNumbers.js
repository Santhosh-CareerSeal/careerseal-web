// One-time clean-up: remove the Aadhaar, passport, PAN and PF numbers already
// saved, now that GRID no longer collects them. Clears the columns on Student
// and the same fields inside Student.publishedProfile (the published snapshot).
// This deletes data and can't be undone, so take a database backup first.
//
//   node scripts/clearIdentityNumbers.js           # dry run, changes nothing
//   node scripts/clearIdentityNumbers.js --apply   # clears the values
//
// The two open "invalid Aadhaar" fraud flags were caused by a bug (the check ran
// on the encrypted value); they're listed here so you can close them in the
// admin panel. This script doesn't change fraud flags.
require('dotenv').config({ path: require('path').join(__dirname, '../', '.env') })
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const APPLY = process.argv.includes('--apply')
const FIELDS = ['aadhaarNumber', 'passportNumber', 'panNumber', 'pfAccountNumber']
const hasValue = (v) => v !== null && v !== undefined && String(v).trim() !== ''

async function run() {
  const students = await prisma.student.findMany({
    select: { id: true, publishedProfile: true, ...Object.fromEntries(FIELDS.map(f => [f, true])) }
  })
  const counts = Object.fromEntries(FIELDS.map(f => [f, 0]))
  let snapshots = 0, rows = 0
  for (const s of students) {
    const data = {}
    for (const f of FIELDS) if (hasValue(s[f])) { data[f] = null; counts[f]++ }
    const pub = s.publishedProfile
    if (pub && typeof pub === 'object' && FIELDS.some(f => hasValue(pub[f]))) {
      const cleaned = { ...pub }
      for (const f of FIELDS) delete cleaned[f]
      data.publishedProfile = cleaned
      snapshots++
    }
    if (Object.keys(data).length) {
      rows++
      if (APPLY) await prisma.student.update({ where: { id: s.id }, data })
    }
  }
  console.log(`${APPLY ? 'Cleared' : 'Would clear'} in ${rows} student(s):`, counts, `and ${snapshots} published snapshot(s).`)

  const flags = await prisma.fraudFlag.findMany({ where: { flagType: 'invalid_aadhaar', status: 'open' }, select: { id: true, studentId: true } })
  if (flags.length) console.log(`Open "invalid Aadhaar" fraud flags to close in the admin panel: ${flags.map(f => f.id).join(', ')}`)
  if (!APPLY) console.log('Dry run only. Run again with --apply to clear the values.')
}

run()
  .catch(e => { console.error(e.message); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
