// Public profile only. Keep account verification off previews and offline exports.
const fs = require('node:fs')
const path = require('node:path')
const home = 'https://quanhoang.io.vn/'
const title = 'Hoàng Minh Quân (Quan Hoang) — AI Product Owner Portfolio'
const description = 'I overthink. So you don’t have to. I’m Quan Hoang, and I build products that make complex problems simpler for everyday people.'
const portrait = home + 'media/quan-about-1440.webp'

function metadata(projects, profile, webBuild, mark) {
  const siteId = home + '#website'
  const personId = home + '#person'
  const person = {
    '@type': 'Person', '@id': personId,
    name: 'Hoàng Minh Quân', alternateName: ['Quan Hoang', 'Hoang Minh Quan'],
    url: home, image: portrait, sameAs: [profile, 'https://github.com/leazua'],
    jobTitle: 'AI Product Owner',
    description: 'Quan Hoang studies Logistics and Supply Chain Management at RMIT University Vietnam. His experience includes internships at Gradion, Manulife and Dibee.',
    affiliation: {'@type': 'CollegeOrUniversity', name: 'RMIT University Vietnam'},
    award: [
      'Estagent — 2nd place, SEA × OpenAI Codex Hackathon Vietnam 2026',
      'Sundew — Best Anti-Fraud Solution, MoMo Tech Contest 2026, Student Track',
      'GreenFlow — Finalist, VinUni Asian Hackathon for Green Future 2026',
      'MeetMate — 3rd place in Track 1, VNPT AI Hackathon 2025'
    ]
  }
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite', '@id': siteId, url: home, name: 'Quan Hoang',
        alternateName: 'Hoàng Minh Quân', author: {'@id': personId}
      },
      {
        '@type': 'ProfilePage', '@id': home + '#profile', url: home, inLanguage: 'en',
        name: title, description, isPartOf: {'@id': siteId}, mainEntity: person,
        hasPart: projects.map(p => ({
          '@type': 'CreativeWork', name: p.name, genre: 'Product case study',
          url: home + '#p-' + p.slug, description: p.one, author: {'@id': personId}
        }))
      }
    ]
  }
  const json = JSON.stringify(graph).replace(/</g, '\\u003c')
  const verify = webBuild && process.env.VERCEL_ENV === 'production'
    ? '<meta name="google-site-verification" content="1gRyYRsF70_aQ6OZbx6aAI_u08xoMR7bwQoqtCFGU0U">' : ''
  const icon = webBuild ? '<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">'
    : '<link rel="icon" type="image/svg+xml" href="' + mark + '">'
  return {home, title, description, portrait, verify, icon, json}
}

function publishDiscoveryFiles(dist) {
  fs.copyFileSync(path.join(__dirname, 'media', 'quan-favicon.png'), path.join(dist, 'favicon.png'))
  fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + home + 'sitemap.xml\n')
  // Case studies open in the homepage dialog and share its canonical URL.
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url><loc>' + home + '</loc></url>',
    '</urlset>', ''
  ].join('\n'))
}

module.exports = {metadata, publishDiscoveryFiles}
