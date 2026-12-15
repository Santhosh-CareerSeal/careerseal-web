import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import API_URL from '../config'
import QRCode from 'qrcode'

const CAREER_FIELDS = [
  { label: 'Software Engineer', color: 'teal', delay: '0s', pos: { top: '4%', left: '3%' }, rot: '-5deg' },
  { label: 'UI/UX Designer', color: 'amber', delay: '0.5s', pos: { top: '3%', right: '5%' }, rot: '4deg' },
  { label: 'Data Scientist', color: 'white', delay: '1s', pos: { top: '18%', left: '0%' }, rot: '-3deg' },
  { label: 'Product Manager', color: 'blue', delay: '1.5s', pos: { top: '18%', right: '1%' }, rot: '3deg' },
  { label: 'DevOps Engineer', color: 'teal', delay: '0.3s', pos: { top: '34%', left: '0%' }, rot: '-2deg' },
  { label: 'Cloud Architect', color: 'amber', delay: '0.8s', pos: { top: '34%', right: '0%' }, rot: '2deg' },
  { label: 'Chartered Accountant', color: 'white', delay: '1.2s', pos: { bottom: '28%', left: '1%' }, rot: '4deg' },
  { label: 'Marketing Manager', color: 'blue', delay: '0.6s', pos: { bottom: '28%', right: '1%' }, rot: '-4deg' },
  { label: 'Civil Engineer', color: 'teal', delay: '1.8s', pos: { bottom: '13%', left: '4%' }, rot: '-3deg' },
  { label: 'Doctor / MBBS', color: 'amber', delay: '1.1s', pos: { bottom: '13%', right: '4%' }, rot: '3deg' },
  { label: 'Business Analyst', color: 'white', delay: '0.4s', pos: { bottom: '2%', left: '12%' }, rot: '2deg' },
  { label: 'Graphic Designer', color: 'blue', delay: '1.6s', pos: { bottom: '2%', right: '10%' }, rot: '-2deg' },
]

const TAG_STYLES = {
  teal: { background: 'rgba(13,115,119,0.2)', border: '1px solid rgba(13,115,119,0.5)', color: 'rgba(93,202,165,0.95)' },
  amber: { background: 'rgba(107,78,219,0.2)', border: '1px solid rgba(107,78,219,0.5)', color: 'rgba(179,160,247,0.98)' },
  white: { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.75)' },
  blue: { background: 'rgba(93,202,165,0.14)', border: '1px solid rgba(93,202,165,0.4)', color: 'rgba(159,225,203,0.95)' },
}

const BOLTS = [0, 45, 90, 135, 180, 225, 270, 315]
const BOLT_COLORS = [
  'rgba(13,115,119,0.6)', 'rgba(107,78,219,0.55)', 'rgba(255,255,255,0.3)', 'rgba(93,202,165,0.5)',
  'rgba(13,115,119,0.6)', 'rgba(107,78,219,0.55)', 'rgba(255,255,255,0.3)', 'rgba(93,202,165,0.5)'
]

function GridCard() {
  const navigate = useNavigate()
  const [flipped, setFlipped] = useState(false)
  const [gridCard, setGridCard] = useState(null)
  const [student, setStudent] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notPublished, setNotPublished] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [verifiedSkills, setVerifiedSkills] = useState([])
  const [qrImg, setQrImg] = useState('')
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token')
        if (!token) { navigate('/login'); return }
        const [gridRes, profileRes, examRes] = await Promise.all([
          axios.get(`${API_URL}/api/grid`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${API_URL}/api/profile/details`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${API_URL}/api/exams`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { skillStatus: [] } }))
        ])
        setGridCard(gridRes.data.gridCard)
        setStudent(gridRes.data.published) // the PUBLISHED snapshot, not the live draft
        setNotPublished(!gridRes.data.published)
        setVerifiedSkills(examRes.data.skillStatus || [])
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}')
        setUser(storedUser)
      } catch (err) {
        navigate('/login')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const getInitials = (name) => name ? name.charAt(0).toUpperCase() : 'U'
  const gcIsExperienced = student?.workStatus === 'Experienced'
  let gcProjects = []
  let gcEmployment = []
  try { gcProjects = student?.projects ? JSON.parse(student.projects) : [] } catch (e) {}
  try { gcEmployment = student?.employmentHistory ? JSON.parse(student.employmentHistory) : [] } catch (e) {}
  const allSkills = student?.technicalSkills
    ? student.technicalSkills.split(',').map(s => s.trim())
    : student?.skills ? student.skills.split(',').map(s => s.trim()) : []
  const skillsList = allSkills.filter(skill => {
    const match = verifiedSkills.find(v => v.skill.toLowerCase() === skill.toLowerCase())
    return match && match.status === 'verified'
  })
  const profileUrl = `https://thegridcard.com/id/${gridCard?.gridNumber || 'GRID'}`

  // Generate an on-screen QR of the public résumé link once the number exists.
  useEffect(() => {
    if (!gridCard?.gridNumber || notPublished) { setQrImg(''); return }
    QRCode.toDataURL(`https://thegridcard.com/id/${gridCard.gridNumber}`, { width: 320, margin: 1, color: { dark: '#1A3C6E', light: '#ffffff' } })
      .then(setQrImg).catch(() => setQrImg(''))
  }, [gridCard?.gridNumber, notPublished])

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(profileUrl); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 1600) } catch { /* no-op */ }
  }
  const shareUrl = `https://thegridcard.com/api/profile-preview?gridNumber=${gridCard?.gridNumber || 'GRID'}`

  const handleDownload = async () => {
    setDownloading(true)
    try {
      const CW = 1012, CH = 638
      const canvas = document.createElement('canvas')
      canvas.width = CW
      canvas.height = CH * 2 + 40
      const ctx = canvas.getContext('2d')

      const drawRR = (x, y, w, h, r) => {
        ctx.beginPath()
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y)
        ctx.quadraticCurveTo(x + w, y, x + w, y + r)
        ctx.lineTo(x + w, y + h - r)
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
        ctx.lineTo(x + r, y + h)
        ctx.quadraticCurveTo(x, y + h, x, y + h - r)
        ctx.lineTo(x, y + r)
        ctx.quadraticCurveTo(x, y, x + r, y)
        ctx.closePath()
      }

      // ── FRONT ──
      const grad = ctx.createLinearGradient(0, 0, CW, CH)
      grad.addColorStop(0, '#1A3C6E')
      grad.addColorStop(0.55, '#3c3489')
      grad.addColorStop(1, '#0D7377')
      drawRR(0, 0, CW, CH, 40); ctx.fillStyle = grad; ctx.fill()

      const glow = ctx.createRadialGradient(CW - 100, -80, 0, CW - 100, -80, 380)
      glow.addColorStop(0, 'rgba(107,78,219,0.28)'); glow.addColorStop(1, 'transparent')
      ctx.fillStyle = glow; ctx.fillRect(0, 0, CW, CH)

      // ROW 1 — GRID brand + GRID CARD
      ctx.fillStyle = '#6b4edb'
      ctx.beginPath(); ctx.arc(50, 56, 18, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath(); ctx.moveTo(42, 57); ctx.lineTo(47, 62); ctx.lineTo(58, 50); ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 22px system-ui'; ctx.textAlign = 'left'
      ctx.fillText('GRID', 76, 63)
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.font = '16px system-ui'; ctx.textAlign = 'right'
      ctx.fillText('GRID CARD', CW - 50, 63)

      // ROW 2 — Photo + Name + Contact
      const photoSize = 110
      const photoX = 50 + photoSize / 2
      const photoY = CH / 2

      ctx.fillStyle = '#6b4edb'
      ctx.beginPath(); ctx.arc(photoX, photoY, photoSize / 2 + 4, 0, Math.PI * 2); ctx.fill()

      if (student?.photoUrl) {
        try {
          const img = new Image(); img.crossOrigin = 'anonymous'
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = student.photoUrl })
          ctx.save(); ctx.beginPath(); ctx.arc(photoX, photoY, photoSize / 2, 0, Math.PI * 2); ctx.clip()
          ctx.drawImage(img, photoX - photoSize / 2, photoY - photoSize / 2, photoSize, photoSize)
          ctx.restore()
        } catch {
          ctx.fillStyle = 'white'; ctx.font = 'bold 44px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
          ctx.fillText(getInitials(user?.name), photoX, photoY); ctx.textBaseline = 'alphabetic'
        }
      } else {
        ctx.fillStyle = 'white'; ctx.font = 'bold 44px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(getInitials(user?.name), photoX, photoY); ctx.textBaseline = 'alphabetic'
      }

      const textX = 50 + photoSize + 20
      ctx.fillStyle = 'white'; ctx.font = 'bold 52px system-ui'; ctx.textAlign = 'left'
      ctx.fillText(user?.name || '', textX, photoY - 10)
      ctx.fillStyle = '#5DCAA5'; ctx.font = '500 28px system-ui'
      ctx.fillText(student?.contactNumber ? `+91 ${student.contactNumber}` : user?.email || '', textX, photoY + 40)

      // ROW 3 — GRID NUMBER + Verified
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '14px system-ui'; ctx.textAlign = 'left'
      ctx.fillText('GRID NUMBER', 50, CH - 72)
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = 'bold 30px system-ui'
      ctx.fillText(gridCard?.gridNumber || '', 50, CH - 38)
      ctx.fillStyle = '#5DCAA5'
      ctx.beginPath(); ctx.arc(CW - 240, CH - 46, 10, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#5DCAA5'; ctx.font = 'bold 22px system-ui'
      ctx.fillText('GRID Verified', CW - 220, CH - 38)
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.font = '16px system-ui'; ctx.textAlign = 'right'
      ctx.fillText('thegridcard.com', CW - 50, CH - 38)

      // Fold line
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.font = '14px system-ui'; ctx.textAlign = 'center'
      ctx.fillText('— — — fold here — — —', CW / 2, CH + 24)

      // ── BACK ──
      const BY = CH + 40
      const bgrad = ctx.createLinearGradient(0, BY, CW, BY + CH)
      bgrad.addColorStop(0, '#0D2A52'); bgrad.addColorStop(1, '#1A3C6E')
      drawRR(0, BY, CW, CH, 40); ctx.fillStyle = bgrad; ctx.fill()

      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, BY, CW, 72)

      ctx.fillStyle = '#6b4edb'
      ctx.beginPath(); ctx.arc(62, BY + 130, 16, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(55, BY + 131); ctx.lineTo(59, BY + 135); ctx.lineTo(69, BY + 125); ctx.stroke()
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '600 18px system-ui'; ctx.textAlign = 'left'
      ctx.fillText('GRID', 86, BY + 136)

      ctx.fillStyle = 'white'; ctx.font = 'bold 52px system-ui'
      ctx.fillText('Scan to view', 60, BY + 220)
      ctx.fillText('my resume', 60, BY + 280)
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.font = '22px system-ui'
      ctx.fillText('No app needed · Opens instantly', 60, BY + 328)

      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      drawRR(60, BY + 356, 580, 56, 10); ctx.fill()
      ctx.strokeStyle = 'rgba(13,115,119,0.5)'; ctx.lineWidth = 1
      drawRR(60, BY + 356, 580, 56, 10); ctx.stroke()
      ctx.fillStyle = '#5DCAA5'; ctx.font = 'bold 18px system-ui'
      ctx.fillText(`thegridcard.com/id/${gridCard?.gridNumber || ''}`, 80, BY + 390)

      const qrDataUrl = await QRCode.toDataURL(profileUrl, {
        width: 300, margin: 2,
        color: { dark: '#1A3C6E', light: '#ffffff' }
      })
      const qrImg = new Image()
      await new Promise((res) => { qrImg.onload = res; qrImg.src = qrDataUrl })
      const qrSize = 300
      const qrX = CW - qrSize - 60
      const qrY = BY + (CH - qrSize) / 2 + 20
      ctx.fillStyle = 'white'
      drawRR(qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 18); ctx.fill()
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)

      const link = document.createElement('a')
      link.download = `GRID-Card-${gridCard?.gridNumber || 'card'}.png`
      link.href = canvas.toDataURL('image/png', 1.0); link.click()
    } catch (err) { console.error('Download error:', err) }
    finally { setDownloading(false) }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#0a0e20' }}>
      <p className="text-white text-xl font-bold">Loading GRID...</p>
    </div>
  )

  if (notPublished) return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center" style={{ background: '#0a0e20', fontFamily: 'system-ui, sans-serif' }}>
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5" style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)' }}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z"/><path d="M7 9h10M7 13h6"/></svg>
      </div>
      <h1 className="text-white text-xl font-extrabold mb-2">Your GRID Card isn't published yet</h1>
      <p className="text-white/50 text-sm mb-6 max-w-sm">Fill in your profile, then tap <b className="text-white/80">Move to GRID</b> to publish it. Your card and public profile only show published data.</p>
      <button onClick={() => navigate('/profile-details')}
        className="grid-shine text-white font-bold px-6 py-3 rounded-xl" style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)' }}>
        Go to profile →
      </button>
    </div>
  )

  return (
    <div className="min-h-screen" style={{ background: '#0a0e20', fontFamily: 'system-ui, sans-serif' }}>
      <style>{`
        @keyframes pulse1{0%{opacity:0.8;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(2)}}
        @keyframes pulse2{0%{opacity:0.6;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.8)}}
        @keyframes pulse3{0%{opacity:0.5;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.6)}}
        @keyframes pulse4{0%{opacity:0.4;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.5)}}
        @keyframes pulse5{0%{opacity:0.3;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.4)}}
        @keyframes floatTag{0%,100%{transform:translateY(0px) rotate(var(--rot))}50%{transform:translateY(-10px) rotate(var(--rot))}}
        @keyframes flicker{0%,100%{opacity:0.6}50%{opacity:0.15}}
        .energy-ring{position:absolute;border-radius:50%;top:50%;left:50%;transform:translate(-50%,-50%)}
        .field-tag{position:absolute;border-radius:20px;padding:5px 12px;font-size:11px;font-weight:600;white-space:nowrap;animation:floatTag 3s ease-in-out infinite}
        .bolt{position:absolute;top:50%;left:50%;width:2px;transform-origin:0 0;animation:flicker 1.5s ease-in-out infinite}
      `}</style>

      {/* Navbar */}
      <div style={{ background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => navigate('/dashboard')}>
          <img src="/logo-mark-white.svg" alt="GRID" width="18" height="18" />
          <span style={{ color: 'white', fontWeight: '700', fontSize: 'clamp(12px, 3.5vw, 16px)' }}>GRID</span>
        </div>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
          <button onClick={() => navigate('/dashboard')} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '13px' }}>Dashboard</button>
          <button onClick={() => navigate('/jobs')} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '13px' }}>Jobs</button>
          <button onClick={() => navigate('/tracker')} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '13px' }}>Applications</button>
        </div>
      </div>

      {!flipped ? (
        <div style={{ position: 'relative', minHeight: 'calc(100vh - 57px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>

          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(13,115,119,0.2) 0%, rgba(26,60,110,0.15) 40%, transparent 70%)' }}></div>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 30% 70%, rgba(107,78,219,0.12) 0%, transparent 50%)' }}></div>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 70% 30%, rgba(93,202,165,0.08) 0%, transparent 50%)' }}></div>

          <div className="energy-ring" style={{ width: '300px', height: '300px', border: '1.5px solid #6b4edb', animation: 'pulse1 2.5s ease-out infinite' }}></div>
          <div className="energy-ring" style={{ width: '380px', height: '380px', border: '1.5px solid #1A3C6E', animation: 'pulse2 2.5s ease-out infinite 0.5s' }}></div>
          <div className="energy-ring" style={{ width: '460px', height: '460px', border: '1.5px solid #0D7377', animation: 'pulse3 2.5s ease-out infinite 1s' }}></div>
          <div className="energy-ring" style={{ width: '540px', height: '540px', border: '1px solid rgba(255,255,255,0.25)', animation: 'pulse4 2.5s ease-out infinite 1.5s' }}></div>
          <div className="energy-ring" style={{ width: '620px', height: '620px', border: '1px solid rgba(93,202,165,0.2)', animation: 'pulse5 3s ease-out infinite 0.8s' }}></div>
          <div className="energy-ring" style={{ width: '700px', height: '700px', border: '1px solid rgba(107,78,219,0.18)', animation: 'pulse1 3.5s ease-out infinite 1.3s' }}></div>

          {BOLTS.map((angle, i) => (
            <div key={i} className="bolt" style={{ height: '200px', background: `linear-gradient(to bottom, ${BOLT_COLORS[i]}, transparent)`, transform: `rotate(${angle}deg)`, animationDelay: `${i * 0.25}s` }}></div>
          ))}

          {CAREER_FIELDS.map((field, i) => (
            <span key={i} className="field-tag" style={{ ...field.pos, '--rot': field.rot, ...TAG_STYLES[field.color], animationDelay: field.delay }}>{field.label}</span>
          ))}

          {/* ATM Card — 3 row layout */}
          <div
            onClick={() => setFlipped(true)}
            style={{ position: 'relative', zIndex: 10, width: 'min(360px, 85vw)', height: 'min(216px, 51vw)', borderRadius: '16px', background: 'linear-gradient(135deg, #1A3C6E 0%, #3c3489 55%, #0D7377 100%)', padding: 'clamp(12px, 4vw, 20px) clamp(14px, 5vw, 24px)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer', boxShadow: '0 0 60px rgba(107,78,219,0.35), 0 0 120px rgba(107,78,219,0.12)', border: '1px solid rgba(107,78,219,0.5)', transition: 'transform 0.2s', overflow: 'hidden' }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.03)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            <div style={{ position: 'absolute', top: 0, right: 0, width: '200px', height: '200px', borderRadius: '50%', background: 'rgba(107,78,219,0.16)', transform: 'translate(40px,-40px)' }}></div>

            {/* Row 1 — GRID brand + GRID CARD */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <img src="/logo-mark-white.svg" alt="GRID" width="14" height="14" />
                <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: '9px', letterSpacing: '2px', fontWeight: '700' }}>GRID</span>
              </div>
              <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: '9px' }}>GRID CARD</span>
            </div>

            {/* Row 2 — Photo + Name + Contact */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(6px, 2vw, 12px)', position: 'relative', zIndex: 1 }}>
              {student?.photoUrl ? (
                <img src={student.photoUrl} alt="Profile" style={{ width: 'clamp(36px, 10vw, 56px)', height: 'clamp(36px, 10vw, 56px)', borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.25)', flexShrink: 0 }} />
              ) : (
                <div style={{ width: 'clamp(36px, 10vw, 56px)', height: 'clamp(36px, 10vw, 56px)', borderRadius: '50%', background: 'linear-gradient(135deg,#6b4edb,#0d7377)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 'clamp(14px, 5vw, 22px)', fontWeight: '700', border: '2px solid rgba(255,255,255,0.25)', flexShrink: 0 }}>
                  {getInitials(user?.name)}
                </div>
              )}
              <div>
                <p style={{ color: 'white', fontSize: 'clamp(13px, 4vw, 18px)', fontWeight: '700', margin: '0 0 4px', letterSpacing: '0.3px' }}>{user?.name}</p>
                <p style={{ color: '#5DCAA5', fontSize: 'clamp(9px, 2.5vw, 11px)', fontWeight: '500', margin: 0 }}>
                  {student?.contactNumber ? `+91 ${student.contactNumber}` : user?.email || ''}
                </p>
              </div>
            </div>

            {/* Row 3 — GRID NUMBER + Verified */}
            <div style={{ position: 'relative', zIndex: 1 }}>
              <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: '7px', letterSpacing: '2px', margin: '0 0 4px' }}>GRID NUMBER</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: 'clamp(9px, 3vw, 13px)', fontWeight: '700', letterSpacing: '1px', margin: 0 }}>{gridCard?.gridNumber || 'Generating...'}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#5DCAA5' }}></div>
                  <span style={{ color: '#5DCAA5', fontSize: '10px', fontWeight: '600' }}>Verified</span>
                </div>
              </div>
            </div>
          </div>

          {gridCard?.placement && (
            <div style={{ position: 'relative', zIndex: 10, marginTop: '18px', display: 'flex', justifyContent: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', background: 'rgba(93,202,165,0.12)', border: '1px solid rgba(93,202,165,0.45)', borderRadius: '12px', padding: '10px 16px', maxWidth: '360px' }}>
                <span style={{ fontSize: '18px', flexShrink: 0 }}>🏅</span>
                <div style={{ textAlign: 'left' }}>
                  <p style={{ color: '#9FE1CB', fontSize: '13px', fontWeight: 700, margin: 0 }}>
                    Placed at {gridCard.placement.companyName}{gridCard.placement.role ? ` · ${gridCard.placement.role}` : ''}
                  </p>
                  {gridCard.placement.verifiedBy && (
                    <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', margin: '2px 0 0' }}>
                      ✓ Verified by {gridCard.placement.verifiedBy}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div style={{ position: 'relative', zIndex: 10, marginTop: '20px', textAlign: 'center' }}>
            <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: '12px', margin: '0 0 12px' }}>Your verified identity unlocks every opportunity</p>
            <button onClick={handleDownload} disabled={downloading} className="grid-shine" style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)', color: 'white', border: 'none', borderRadius: '10px', padding: '10px 28px', fontSize: '13px', fontWeight: '700', cursor: downloading ? 'not-allowed' : 'pointer', opacity: downloading ? 0.7 : 1 }}>
              {downloading ? 'Generating...' : 'Download Card'}
            </button>

            {/* Share: QR + public link to the verified résumé */}
            {qrImg && (
              <div style={{ marginTop: '26px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '16px', padding: '20px', maxWidth: '340px', marginLeft: 'auto', marginRight: 'auto' }}>
                <img src={qrImg} alt="GRID résumé QR" style={{ width: '132px', height: '132px', borderRadius: '10px', display: 'block', margin: '0 auto 12px' }} />
                <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '12.5px', fontWeight: 700, margin: '0 0 2px' }}>Scan to open your verified résumé</p>
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', margin: '0 0 12px' }}>Recruiters see your résumé; contact stays private until they sign in.</p>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', background: 'rgba(255,255,255,0.08)', borderRadius: '9px', padding: '8px 10px' }}>
                  <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, textAlign: 'left' }}>thegridcard.com/id/{gridCard?.gridNumber}</span>
                  <button onClick={copyLink} style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)', color: 'white', border: 'none', borderRadius: '7px', padding: '6px 12px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {linkCopied ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ minHeight: 'calc(100vh - 57px)', background: '#f4f5f7', padding: '30px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', maxWidth: '794px', marginBottom: '16px' }}>
            <button onClick={() => setFlipped(false)} style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)', color: 'white', border: 'none', borderRadius: '10px', padding: '8px 18px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}>← Back to GRID</button>
            <p style={{ color: '#6b7280', fontSize: '12px' }}>A4 Resume View · Not editable</p>
          </div>
          <div style={{ width: '100%', overflowX: 'auto', overflowY: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: '100vw' }}>
          <div style={{ width: '794px', background: 'white', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.15)', display: 'flex', minHeight: '1000px', transformOrigin: 'top left' }}>
            <div style={{ width: '260px', background: 'linear-gradient(170deg,#0c1f3d,#3c3489)', padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: '20px', flexShrink: 0 }}>
              <div style={{ textAlign: 'center' }}>
                {student?.photoUrl ? (
                  <img src={student.photoUrl} alt="Profile" style={{ width: '100px', height: '100px', borderRadius: '50%', objectFit: 'cover', margin: '0 auto 14px', border: '3px solid rgba(255,255,255,0.2)', display: 'block' }} />
                ) : (
                  <div style={{ width: '100px', height: '100px', borderRadius: '50%', background: 'linear-gradient(135deg,#6b4edb,#0d7377)', margin: '0 auto 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '40px', fontWeight: '600' }}>
                    {getInitials(user?.name)}
                  </div>
                )}
                <p style={{ color: 'white', fontSize: 'clamp(13px, 4vw, 18px)', fontWeight: '700', margin: '0 0 4px' }}>{user?.name}</p>
                {student?.jobTitle && <p style={{ color: '#5DCAA5', fontSize: '12px', margin: '0 0 4px' }}>{student.jobTitle}</p>}
                {student?.workStatus && <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '11px', margin: 0 }}>{student.workStatus}</p>}
              </div>
              {(student?.contactNumber || user?.email) && (
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', letterSpacing: '2px', margin: '0 0 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>CONTACT</p>
                  {student?.contactNumber && <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '11px', margin: '0 0 6px' }}>📱 +91 {student.contactNumber}</p>}
                  {user?.email && <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '11px', margin: '0 0 6px', wordBreak: 'break-all' }}>✉️ {user.email}</p>}
                  {student?.city && <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '11px', margin: 0 }}>📍 {student.city}{student.state ? `, ${student.state}` : ''}</p>}
                </div>
              )}
              {skillsList.length > 0 && (
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', letterSpacing: '2px', margin: '0 0 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>SKILLS</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {skillsList.map((skill, i) => <span key={i} style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.85)', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>{skill}</span>)}
                  </div>
                </div>
              )}
              {student?.languagesKnown && (
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', letterSpacing: '2px', margin: '0 0 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>LANGUAGES</p>
                  {student.languagesKnown.split(',').map((l, i) => <p key={i} style={{ color: 'rgba(255,255,255,0.75)', fontSize: '11px', margin: '0 0 4px' }}>{l.trim()}</p>)}
                </div>
              )}
              {student?.hobbies && (
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', letterSpacing: '2px', margin: '0 0 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px' }}>HOBBIES</p>
                  {student.hobbies.split(',').map((h, i) => <p key={i} style={{ color: 'rgba(255,255,255,0.75)', fontSize: '11px', margin: '0 0 4px' }}>{h.trim()}</p>)}
                </div>
              )}
              <div style={{ marginTop: 'auto' }}>
                <div style={{ background: 'linear-gradient(135deg,#6b4edb,#0d7377)', borderRadius: '8px', padding: '8px 12px', textAlign: 'center', marginBottom: '6px' }}>
                  <p style={{ color: 'white', fontSize: '9px', letterSpacing: '1.5px', margin: 0, fontWeight: '700' }}>GRID VERIFIED</p>
                </div>
                <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: '8px', textAlign: 'center', margin: 0, wordBreak: 'break-all' }}>{gridCard?.gridNumber}</p>
              </div>
            </div>
            <div style={{ flex: 1, padding: '32px 28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {student?.bio && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 8px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>ABOUT ME</p><p style={{ fontSize: '13px', color: '#444', lineHeight: '1.6', margin: 0 }}>{student.bio}</p></div>}
              {(student?.collegeName || student?.schoolName) && (
                <div>
                  <p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 12px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>EDUCATION</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {student?.pgCollegeName && <div><p style={{ fontSize: '14px', fontWeight: '700', color: '#1A3C6E', margin: '0 0 2px' }}>{student.pgDegree} {student.pgBranch && `— ${student.pgBranch}`}</p><p style={{ fontSize: '12px', color: '#0D7377', margin: '0 0 2px' }}>{student.pgCollegeName}</p><p style={{ fontSize: '11px', color: '#9ca3af', margin: 0 }}>{student.pgPassingYear} {student.pgCGPA && `· ${student.pgCGPA}`}</p></div>}
                    {student?.collegeName && <div><p style={{ fontSize: '14px', fontWeight: '700', color: '#1A3C6E', margin: '0 0 2px' }}>{student.degree} {student.branch && `— ${student.branch}`}</p><p style={{ fontSize: '12px', color: '#0D7377', margin: '0 0 2px' }}>{student.collegeName}</p><p style={{ fontSize: '11px', color: '#9ca3af', margin: 0 }}>{student.collegePassingYear} {student.collegeCGPA && `· CGPA ${student.collegeCGPA}`}</p></div>}
                    {student?.twelfthSchoolName && <div><p style={{ fontSize: '13px', fontWeight: '600', color: '#333', margin: '0 0 2px' }}>12th — {student.twelfthBoard}</p><p style={{ fontSize: '12px', color: '#0D7377', margin: '0 0 2px' }}>{student.twelfthSchoolName}</p><p style={{ fontSize: '11px', color: '#9ca3af', margin: 0 }}>{student.twelfthPassingYear} {student.twelfthPercentage && `· ${student.twelfthPercentage}`}</p></div>}
                    {student?.schoolName && <div><p style={{ fontSize: '13px', fontWeight: '600', color: '#333', margin: '0 0 2px' }}>10th — {student.schoolBoard}</p><p style={{ fontSize: '12px', color: '#0D7377', margin: '0 0 2px' }}>{student.schoolName}</p><p style={{ fontSize: '11px', color: '#9ca3af', margin: 0 }}>{student.schoolPassingYear} {student.schoolPercentage && `· ${student.schoolPercentage}`}</p></div>}
                  </div>
                </div>
              )}
              {student?.workExperience && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 8px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>{gcIsExperienced ? 'PROFESSIONAL SUMMARY' : 'SUMMARY'}</p><p style={{ fontSize: '13px', color: '#555', lineHeight: '1.6', margin: 0 }}>{student.workExperience}</p></div>}
              {gcIsExperienced && gcEmployment.length > 0 && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 12px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>WORK EXPERIENCE</p><div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>{gcEmployment.map((job, i) => <div key={i} style={{ borderLeft: '3px solid #0D7377', paddingLeft: '12px' }}><p style={{ fontSize: '14px', fontWeight: '700', color: '#1A3C6E', margin: '0 0 2px' }}>{job.role || 'Role'}{job.company ? ` — ${job.company}` : ''}</p>{job.duration && <p style={{ fontSize: '11px', color: '#9ca3af', margin: '0 0 6px' }}>{job.duration}</p>}{(job.projects || []).map((pr, pi) => <div key={pi} style={{ background: '#f8f9fa', borderRadius: '8px', padding: '10px', marginBottom: '6px' }}><p style={{ fontSize: '12px', fontWeight: '700', color: '#0D7377', margin: '0 0 3px' }}>{pr.title || `Project ${pi + 1}`}</p>{pr.details && <p style={{ fontSize: '12px', color: '#555', lineHeight: '1.5', margin: '0 0 3px', whiteSpace: 'pre-line' }}>{pr.details}</p>}{pr.role && <p style={{ fontSize: '11px', color: '#777', margin: 0 }}><b>Role:</b> {pr.role}</p>}</div>)}</div>)}</div></div>}
              {!gcIsExperienced && gcProjects.length > 0 && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 12px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>PROJECTS & INTERNSHIPS</p><div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{gcProjects.map((pr, i) => <div key={i} style={{ borderLeft: '3px solid #0D7377', paddingLeft: '12px' }}><p style={{ fontSize: '14px', fontWeight: '700', color: '#1A3C6E', margin: '0 0 3px' }}>{pr.title || `Project ${i + 1}`}</p>{pr.details && <p style={{ fontSize: '12px', color: '#555', lineHeight: '1.5', margin: '0 0 3px', whiteSpace: 'pre-line' }}>{pr.details}</p>}{pr.role && <p style={{ fontSize: '11px', color: '#777', margin: 0 }}><b>Role:</b> {pr.role}</p>}</div>)}</div></div>}
              {student?.certifications && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 10px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>CERTIFICATIONS</p>{student.certifications.split(',').map((c, i) => <p key={i} style={{ fontSize: '12px', color: '#444', margin: '0 0 4px' }}>✓ {c.trim()}</p>)}</div>}
              {student?.toolsAndSoftware && <div><p style={{ fontSize: '11px', fontWeight: '700', color: '#1A3C6E', letterSpacing: '1.5px', margin: '0 0 10px', paddingBottom: '6px', borderBottom: '2px solid #1A3C6E' }}>TOOLS & SOFTWARE</p><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{student.toolsAndSoftware.split(',').map((t, i) => <span key={i} style={{ background: '#f0f4ff', color: '#1A3C6E', fontSize: '11px', padding: '3px 10px', borderRadius: '4px', fontWeight: '500' }}>{t.trim()}</span>)}</div></div>}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {student?.preferredWorkLocation && <div style={{ background: '#f8f9fa', borderRadius: '8px', padding: '10px 12px' }}><p style={{ fontSize: '9px', fontWeight: '700', color: '#9ca3af', letterSpacing: '1px', margin: '0 0 4px' }}>PREFERRED LOCATION</p><p style={{ fontSize: '12px', color: '#1A3C6E', fontWeight: '600', margin: 0 }}>{student.preferredWorkLocation}</p></div>}
                {student?.expectedSalary && <div style={{ background: '#f8f9fa', borderRadius: '8px', padding: '10px 12px' }}><p style={{ fontSize: '9px', fontWeight: '700', color: '#9ca3af', letterSpacing: '1px', margin: '0 0 4px' }}>EXPECTED SALARY</p><p style={{ fontSize: '12px', color: '#1A3C6E', fontWeight: '600', margin: 0 }}>{student.expectedSalary}</p></div>}
                {student?.noticePeriod && <div style={{ background: '#f8f9fa', borderRadius: '8px', padding: '10px 12px' }}><p style={{ fontSize: '9px', fontWeight: '700', color: '#9ca3af', letterSpacing: '1px', margin: '0 0 4px' }}>NOTICE PERIOD</p><p style={{ fontSize: '12px', color: '#1A3C6E', fontWeight: '600', margin: 0 }}>{student.noticePeriod}</p></div>}
                {student?.preferredJobType && <div style={{ background: '#f8f9fa', borderRadius: '8px', padding: '10px 12px' }}><p style={{ fontSize: '9px', fontWeight: '700', color: '#9ca3af', letterSpacing: '1px', margin: '0 0 4px' }}>JOB TYPE</p><p style={{ fontSize: '12px', color: '#1A3C6E', fontWeight: '600', margin: 0 }}>{student.preferredJobType}</p></div>}
              </div>
          </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default GridCard
