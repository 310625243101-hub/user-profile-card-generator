const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'data', 'profiles.json');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- storage helpers ----------
function readProfiles() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw || '[]');
  } catch (err) {
    return [];
  }
}

function writeProfiles(profiles) {
  fs.writeFileSync(DB_PATH, JSON.stringify(profiles, null, 2));
}

// ---------- string / html helpers ----------
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseSkills(skillsRaw = '') {
  return skillsRaw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 12);
}

function normalizeUrl(url = '') {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Deterministic pastel color from the name, so the same name always gets the same avatar color
const PALETTE = [
  ['#7C3AED', '#C4B5FD'], // purple
  ['#2563EB', '#93C5FD'], // blue
  ['#059669', '#6EE7B7'], // green
  ['#D97706', '#FCD34D'], // amber
  ['#DC2626', '#FCA5A5'], // red
  ['#0891B2', '#67E8F9'], // cyan
  ['#DB2777', '#F9A8D4'], // pink
];

function pickPalette(seed) {
  const hash = crypto.createHash('md5').update(seed).digest('hex');
  const idx = parseInt(hash.slice(0, 8), 16) % PALETTE.length;
  return PALETTE[idx];
}

function buildAvatarDataUri(name) {
  const initials = escapeHtml(getInitials(name));
  const [dark, light] = pickPalette(name || 'anon');
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${light}"/>
      <stop offset="100%" stop-color="${dark}"/>
    </linearGradient>
  </defs>
  <rect width="120" height="120" rx="60" fill="url(#g)"/>
  <text x="50%" y="50%" text-anchor="middle" dy=".35em"
        font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="700" fill="#ffffff">
    ${initials}
  </text>
</svg>`.trim();
  const encoded = Buffer.from(svg).toString('base64');
  return { dataUri: `data:image/svg+xml;base64,${encoded}`, color: dark };
}

// ---------- validation ----------
function buildProfileFromInput(body) {
  const name = (body.name || '').trim();
  if (!name) {
    return { error: 'Name is required.' };
  }
  const bio = (body.bio || '').trim().slice(0, 400);
  const skills = parseSkills(body.skills || '');

  const socialLinks = {
    github: normalizeUrl(body.github || ''),
    linkedin: normalizeUrl(body.linkedin || ''),
    twitter: normalizeUrl(body.twitter || ''),
    portfolio: normalizeUrl(body.portfolio || ''),
  };

  const { dataUri, color } = buildAvatarDataUri(name);

  const profile = {
    id: crypto.randomBytes(6).toString('hex'),
    name,
    bio,
    skills,
    socialLinks,
    avatar: dataUri,
    accentColor: color,
    createdAt: new Date().toISOString(),
  };

  return { profile };
}

// ---------- dynamic HTML card rendering ----------
function renderProfileCardHtml(profile) {
  const skillsHtml = profile.skills.length
    ? profile.skills.map((s) => `<span class="skill-pill">${escapeHtml(s)}</span>`).join('')
    : '<span class="skill-pill skill-pill--empty">No skills listed</span>';

  const linkDefs = [
    { key: 'github', label: 'GitHub' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'twitter', label: 'Twitter / X' },
    { key: 'portfolio', label: 'Portfolio' },
  ];

  const linksHtml = linkDefs
    .filter((l) => profile.socialLinks[l.key])
    .map(
      (l) =>
        `<a class="social-link" href="${escapeHtml(profile.socialLinks[l.key])}" target="_blank" rel="noopener noreferrer">${l.label}</a>`
    )
    .join('');

  return `
<article class="profile-card" style="--accent:${profile.accentColor}">
  <img class="profile-avatar" src="${profile.avatar}" alt="${escapeHtml(profile.name)} avatar" />
  <h2 class="profile-name">${escapeHtml(profile.name)}</h2>
  ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
  <div class="skill-list">${skillsHtml}</div>
  ${linksHtml ? `<div class="social-links">${linksHtml}</div>` : ''}
  <div class="profile-meta">Created ${new Date(profile.createdAt).toLocaleDateString()}</div>
</article>`.trim();
}

// ---------- routes ----------
app.post('/api/profiles', (req, res) => {
  const { error, profile } = buildProfileFromInput(req.body);
  if (error) {
    return res.status(400).json({ success: false, error });
  }

  const profiles = readProfiles();
  profiles.unshift(profile);
  writeProfiles(profiles);

  res.status(201).json({
    success: true,
    profile,
    html: renderProfileCardHtml(profile),
  });
});

app.get('/api/profiles', (req, res) => {
  const profiles = readProfiles();
  res.json({ success: true, profiles });
});

app.get('/api/profiles/:id', (req, res) => {
  const profiles = readProfiles();
  const profile = profiles.find((p) => p.id === req.params.id);
  if (!profile) return res.status(404).json({ success: false, error: 'Profile not found.' });
  res.json({ success: true, profile, html: renderProfileCardHtml(profile) });
});

app.delete('/api/profiles/:id', (req, res) => {
  const profiles = readProfiles();
  const next = profiles.filter((p) => p.id !== req.params.id);
  if (next.length === profiles.length) {
    return res.status(404).json({ success: false, error: 'Profile not found.' });
  }
  writeProfiles(next);
  res.json({ success: true });
});

// Server-rendered standalone card page (shareable permalink)
app.get('/card/:id', (req, res) => {
  const profiles = readProfiles();
  const profile = profiles.find((p) => p.id === req.params.id);
  if (!profile) return res.status(404).send('<h1>Profile not found</h1>');

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(profile.name)} — Profile Card</title>
  <link rel="stylesheet" href="/style.css" />
</head>
<body class="card-page">
  <div class="card-page-wrap">
    ${renderProfileCardHtml(profile)}
    <a class="back-link" href="/">&larr; Create your own card</a>
  </div>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log(`Profile Card Generator running at http://localhost:${PORT}`);
});
