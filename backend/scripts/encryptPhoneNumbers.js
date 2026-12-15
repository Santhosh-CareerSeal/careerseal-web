// One-time fix: encrypt student phone numbers that were saved in plain text.
//
// Covers Student.contactNumber and the phone inside Student.publishedProfile
// (the published GRID snapshot). Safe to run more than once: values that are
// already encrypted are skipped.
//
//   node scripts/encryptPhoneNumbers.js           # dry run, changes nothing
//   node scripts/encryptPhoneNumbers.js --apply   # writes the changes
//
// ENCRYPTION_KEY in backend/.env must be the SAME key as on Render, or the live
// site can't read the numbers back. The script checks this against an existing
// already-encrypted value and stops if the key doesn't match.
require('dotenv').config({ path: require('path').join(__dirname, '../', '.env') })
const crypto = require('crypto')
const { PrismaClient } = require('@prisma/client')
const { encrypt } = require('../utils/encryption')
const prisma = new PrismaClient()

const APPLY = process.argv.includes('--apply')
const ENCRYPTED = /^[0-9a-f]{32}:[0-9a-f]+$/

function strictDecrypt(value) {
  const [ivHex, dataHex] = value.split(':')
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(process.env.ENCRYPTION_KEY, 'hex'), Buffer.from(ivHex, 'hex'))
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString()
}

const needsEncrypting = (v) => typeof v === 'string' && v.trim() !== '' && !ENCRYPTED.test(v)

async function run() {
  if (!/^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY || '')) {
    throw new Error('ENCRYPTION_KEY is missing or not 64 hex characters. Copy it from Render into backend/.env.')
  }

  // Key check: a value already encrypted by the live server (Aadhaar, passport
  // or a phone saved after this fix) must decrypt cleanly with this key.
  const rows0 = await prisma.student.findMany({ select: { aadhaarNumber: true, passportNumber: true, contactNumber: true } })
  const sample = rows0.flatMap(r => [r.aadhaarNumber, r.passportNumber, r.contactNumber]).find(v => v && ENCRYPTED.test(v))
  if (sample) {
    let plain
    try { plain = strictDecrypt(sample) } catch { plain = null }
    if (!plain || !/^[\x20-\x7E]+$/.test(plain)) {
      throw new Error('ENCRYPTION_KEY does not match the key used on the live server. Nothing was changed.')
    }
    console.log('Key check passed: this key matches the live server.')
  } else {
    console.log('Key check skipped: no encrypted value to compare with. Make sure this key is the one on Render.')
  }

  const students = await prisma.student.findMany({ select: { id: true, contactNumber: true, publishedProfile: true } })
  let rows = 0, phones = 0, snapshots = 0
  for (const s of students) {
    const data = {}
    if (needsEncrypting(s.contactNumber)) { data.contactNumber = encrypt(s.contactNumber.trim()); phones++ }
    const pub = s.publishedProfile
    if (pub && typeof pub === 'object' && needsEncrypting(pub.contactNumber)) {
      data.publishedProfile = { ...pub, contactNumber: encrypt(pub.contactNumber.trim()) }
      snapshots++
    }
    if (Object.keys(data).length) {
      rows++
      if (APPLY) await prisma.student.update({ where: { id: s.id }, data })
    }
  }

  console.log(`${APPLY ? 'Encrypted' : 'Would encrypt'}: ${phones} phone number(s) and ${snapshots} published snapshot phone(s) across ${rows} student(s).`)
  if (!APPLY) console.log('Dry run only. Run again with --apply to write the changes.')
}

run()
  .catch(e => { console.error(e.message); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
