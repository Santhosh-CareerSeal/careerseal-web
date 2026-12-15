const { PrismaClient } = require('@prisma/client')
const { encrypt, decrypt } = require('../utils/encryption')
const prisma = new PrismaClient()

const getProfileDetails = async (req, res) => {
  try {
    const userId = req.user.userId
    const student = await prisma.student.findUnique({ where: { userId } })
    if (student) {
      student.aadhaarNumber = decrypt(student.aadhaarNumber)
      student.passportNumber = decrypt(student.passportNumber)
      student.contactNumber = decrypt(student.contactNumber)
    }
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { emailVerified: true } })
    res.json({ student, emailVerified: user?.emailVerified || false })
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

const completeProfile = async (req, res) => {
  try {
    const userId = req.user.userId
    const {
      legalFullName, photoUrl, dateOfBirth, gender, contactNumber, address, city, state, pincode,
      schoolName, schoolBoard, schoolPassingYear, schoolPercentage,
      twelfthSchoolName, twelfthBoard, twelfthPassingYear, twelfthPercentage,
      collegeName, collegeId, degree, branch, collegePassingYear, collegeCGPA,
      pgCollegeName, pgDegree, pgBranch, pgPassingYear, pgCGPA,
      workStatus, currentCompany, jobTitle, workExperience, projects, employmentHistory,
      preferredJobType, preferredWorkLocation, noticePeriod, expectedSalary,
      technicalSkills, softSkills, languagesKnown, certifications, toolsAndSoftware,
      hobbies, pfAccountNumber, aadhaarNumber, passportNumber, digiLockerStatus, bio
    } = req.body

    const encryptedAadhaar = encrypt(aadhaarNumber)
    const encryptedPassport = encrypt(passportNumber)
    const encryptedContact = encrypt(contactNumber)
    const parsedCollegeId = (collegeId && collegeId !== 'other' && !isNaN(parseInt(collegeId))) ? parseInt(collegeId) : null
    const education = `${degree || ''} ${branch || ''} ${collegeName || ''}`.trim()
    const schoolCollege = collegeName || schoolName || ''
    const skills = technicalSkills || ''

    const student = await prisma.student.upsert({
      where: { userId },
      update: {
        legalFullName, photoUrl, dateOfBirth, gender, contactNumber: encryptedContact, address, city, state, pincode,
        schoolName, schoolBoard, schoolPassingYear, schoolPercentage,
        twelfthSchoolName, twelfthBoard, twelfthPassingYear, twelfthPercentage,
        collegeName, collegeId: parsedCollegeId, degree, branch, collegePassingYear, collegeCGPA,
        pgCollegeName, pgDegree, pgBranch, pgPassingYear, pgCGPA,
        workStatus, currentCompany, jobTitle, workExperience, projects, employmentHistory,
        preferredJobType, preferredWorkLocation, noticePeriod, expectedSalary,
        technicalSkills, softSkills, languagesKnown, certifications, toolsAndSoftware,
        hobbies, pfAccountNumber, aadhaarNumber: encryptedAadhaar, passportNumber: encryptedPassport, digiLockerStatus, bio,
        education, schoolCollege, skills, profileComplete: true, hasUnpublishedChanges: true
      },
      create: {
        userId, legalFullName, photoUrl, dateOfBirth, gender, contactNumber: encryptedContact, address, city, state, pincode,
        schoolName, schoolBoard, schoolPassingYear, schoolPercentage,
        twelfthSchoolName, twelfthBoard, twelfthPassingYear, twelfthPercentage,
        collegeName, collegeId: parsedCollegeId, degree, branch, collegePassingYear, collegeCGPA,
        pgCollegeName, pgDegree, pgBranch, pgPassingYear, pgCGPA,
        workStatus, currentCompany, jobTitle, workExperience, projects, employmentHistory,
        preferredJobType, preferredWorkLocation, noticePeriod, expectedSalary,
        technicalSkills, softSkills, languagesKnown, certifications, toolsAndSoftware,
        hobbies, pfAccountNumber, aadhaarNumber: encryptedAadhaar, passportNumber: encryptedPassport, digiLockerStatus, bio,
        education, schoolCollege, skills, profileComplete: true
      }
    })
    // Keep the account display name in sync with the profile's legal name
    let updatedName
    if (legalFullName && legalFullName.trim()) {
      const u = await prisma.user.update({ where: { id: userId }, data: { name: legalFullName.trim() } })
      updatedName = u.name
    }
    res.json({ message: 'Profile saved successfully', student: { ...student, contactNumber: decrypt(student.contactNumber), aadhaarNumber: decrypt(student.aadhaarNumber), passportNumber: decrypt(student.passportNumber) }, name: updatedName })
    try {
      const { checkStudentProfile } = require('../utils/fraudDetection')
      checkStudentProfile(student).catch(e => console.error('Fraud check failed:', e.message))
    } catch (e) { console.error('Fraud check load failed:', e.message) }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

const moveToGrid = async (req, res) => {
  try {
    const userId = req.user.userId
    const student = await prisma.student.findUnique({ where: { userId } })
    if (!student) return res.status(404).json({ message: 'Profile not found' })

    // Gate: email must be verified before publishing a public GRID card
    const gridUser = await prisma.user.findUnique({ where: { id: userId }, select: { emailVerified: true } })
    if (!gridUser || !gridUser.emailVerified) {
      return res.status(403).json({
        message: 'Please verify your email before publishing your GRID card. Recruiters need to know your profile is real.',
        needsVerification: true
      })
    }

    const currentMonth = new Date().getMonth()
    const updatesThisMonth = student.gridLastUpdatedMonth === currentMonth
      ? student.gridUpdatesThisMonth : 0

    if (updatesThisMonth >= 3) {
      return res.status(400).json({ message: 'You can only update your GRID card 3 times per month.' })
    }

    // Snapshot the current (draft) profile as the published version shown on the card / public profile.
    const { publishedProfile: _old, ...snapshot } = student

    await prisma.student.update({
      where: { userId },
      data: {
        gridPublished: true,
        aiSummary: null,
        hasUnpublishedChanges: false,
        publishedProfile: snapshot,
        gridUpdatesThisMonth: updatesThisMonth + 1,
        gridLastUpdatedMonth: currentMonth
      }
    })

    res.json({ message: 'Profile published to GRID successfully', updatesRemaining: 3 - (updatesThisMonth + 1) })
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

const getProfileStatus = async (req, res) => {
  try {
    const userId = req.user.userId
    const student = await prisma.student.findUnique({ where: { userId } })
    res.json({ profileComplete: student?.profileComplete || false })
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

module.exports = { getProfileDetails, completeProfile, moveToGrid, getProfileStatus }
