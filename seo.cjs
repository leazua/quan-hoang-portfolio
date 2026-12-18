// Public profile only. Keep account verification off previews and offline exports.
const fs = require('node:fs')
const path = require('node:path')
const home = 'https://quanhoang.io.vn/'
const title = "Quan Hoang's Portfolio"
const description = 'I overthink. So you don’t have to. I’m Quan Hoang, and I build products that make complex problems simpler for everyday people.'
const portrait = home + 'media/quan-about-1440.webp'
const previewFile = 'quan-hoang-portfolio-1154.jpg'
const preview = home + 'media/' + previewFile

function casePath(slug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Invalid project slug')
  return '/projects/' + slug
}
function caseURL(slug) {
  return new URL(casePath(slug), home).href
}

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
        primaryImageOfPage: {
          '@type': 'ImageObject', url: preview, width: 1154, height: 1154
        },
        hasPart: projects.map(p => ({
          '@type': 'Article', '@id': caseURL(p.slug) + '#article', name: p.name, genre: 'Product case study',
          url: caseURL(p.slug), description: p.one, author: {'@id': personId}
        }))
      }
    ]
  }
  const json = JSON.stringify(graph).replace(/</g, '\\u003c')
  const verify = webBuild && process.env.VERCEL_ENV === 'production'
    ? '<meta name="google-site-verification" content="1gRyYRsF70_aQ6OZbx6aAI_u08xoMR7bwQoqtCFGU0U">' : ''
  const icon = webBuild ? '<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png">'
    : '<link rel="icon" type="image/svg+xml" href="' + mark + '">'
  return {home, title, description, preview, verify, icon, json}
}

function publishDiscoveryFiles(dist, projects) {
  fs.copyFileSync(path.join(__dirname, 'media', previewFile), path.join(dist, 'media', previewFile))
  const png = fs.readFileSync(path.join(__dirname, 'media', 'quan-favicon.png'))
  fs.writeFileSync(path.join(dist, 'favicon.png'), png)
  // Clients requesting the conventional /favicon.ico get the same PNG in an ICO container.
  const iconHeader = Buffer.from([0,0,1,0,1,0, 192,192,0,0,1,0,32,0, 0,0,0,0, 22,0,0,0])
  iconHeader.writeUInt32LE(png.length, 14)
  fs.writeFileSync(path.join(dist, 'favicon.ico'), Buffer.concat([iconHeader, png]))
  fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + home + 'sitemap.xml\n')
  // One canonical URL per document. Dialog links remain alternate views of the homepage.
  const urls = [home, ...projects.map(p => caseURL(p.slug))]
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(url => '  <url><loc>' + url + '</loc></url>'),
    '</urlset>', ''
  ].join('\n'))
}

module.exports = {home, casePath, caseURL, metadata, publishDiscoveryFiles}
