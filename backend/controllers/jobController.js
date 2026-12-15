const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const getAllJobs = async (req, res) => {
  try {
    // Find the student's college (if logged in as student)
    let studentCollegeId = null
    if (req.user && req.user.userId) {
      const student = await prisma.student.findUnique({ where: { userId: req.user.userId }, select: { collegeId: true } })
      studentCollegeId = student ? student.collegeId : null
    }
    // Show jobs that are open to all (targetCollegeId null) OR target the student's college
    const jobs = await prisma.job.findMany({
      where: {
        OR: [
          { targetCollegeId: null },
          ...(studentCollegeId ? [{ targetCollegeId: studentCollegeId }] : [])
        ]
      },
      include: { company: true },
      orderBy: { createdAt: 'desc' }
    })
    // attach public rating (only when a company has 5+ ratings)
    const companyIds = [...new Set(jobs.map(j => j.company?.id).filter(Boolean))]
    const ratingMap = {}
    if (companyIds.length) {
      const grouped = await prisma.companyRating.groupBy({
        by: ['companyId'],
        where: { companyId: { in: companyIds } },
        _avg: { stars: true },
        _count: { stars: true }
      })
      grouped.forEach(g => {
        if (g._count.stars >= 5) {
          ratingMap[g.companyId] = { average: Math.round(g._avg.stars * 10) / 10, count: g._count.stars }
        }
      })
    }
    const jobsWithRating = jobs.map(j => ({
      ...j,
      companyRating: j.company?.id ? (ratingMap[j.company.id] || null) : null
    }))
    res.json({ jobs: jobsWithRating })
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

module.exports = { getAllJobs }
