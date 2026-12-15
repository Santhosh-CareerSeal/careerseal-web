// The only student fields a company may see in lists (applicants, talent search).
// Never include phone, address, date of birth, ID numbers or other private
// fields here: contact details go through the public profile page instead,
// which shows them to signed-in recruiters only.
const STUDENT_FIELDS_FOR_COMPANIES = {
  id: true,
  gridNumber: true,
  gridPublished: true,
  photoUrl: true,
  city: true,
  state: true,
  workStatus: true,
  jobTitle: true,
  currentCompany: true,
  preferredJobType: true,
  preferredWorkLocation: true,
  technicalSkills: true,
  skills: true,
  degree: true,
  branch: true,
  collegeName: true,
  collegePassingYear: true,
  collegeCGPA: true,
}

// For applicants: the company also sees the applicant's name and email,
// because the student chose to apply to that company's job.
const applicantSelect = {
  select: { ...STUDENT_FIELDS_FOR_COMPANIES, user: { select: { name: true, email: true } } }
}

// For talent search: name only, no email.
const talentSelect = { ...STUDENT_FIELDS_FOR_COMPANIES, user: { select: { name: true } } }

module.exports = { STUDENT_FIELDS_FOR_COMPANIES, applicantSelect, talentSelect }
