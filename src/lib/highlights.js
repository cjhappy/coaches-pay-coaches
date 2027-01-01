// The quick facts on a listing. Everything is optional, and only what the
// coach filled in is shown. Plain JavaScript, because the server uses it too.
export const AGES = ['Under 8', '8 to 10', '11 to 13', 'High school', 'College and up', 'All ages']
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Any level']
export const INSIDE = ['Diagrams', 'Coaching points', 'Progressions', 'Printable sheets', 'Editable files', 'Video links', 'Weekly schedule', 'Templates']

const KINDS = { pdf: 'PDF', doc: 'Word', docx: 'Word', ppt: 'PowerPoint', pptx: 'PowerPoint', xls: 'Excel', xlsx: 'Excel', csv: 'Spreadsheet', zip: 'ZIP folder', mp4: 'Video', mov: 'Video', mp3: 'Audio', jpg: 'Image', jpeg: 'Image', png: 'Image', key: 'Keynote', pages: 'Pages' }
export const fileKind = name => KINDS[(name || '').split('.').pop().toLowerCase()] || null

// [icon, label, value] for each fact worth showing
export function factsOf(listing) {
  const h = listing.highlights || {}
  return [
    ['file', 'Download', fileKind(listing.file_name)],
    ['pages', 'Pages', h.pages > 0 ? String(h.pages) : null],
    ['ages', 'Ages', h.ages?.length ? h.ages.join(', ') : null],
    ['level', 'Skill level', h.level],
    ['time', 'Time to run', h.time],
    ['players', 'Players', h.players],
    ['gear', 'Equipment', h.equipment],
    ['inside', "What's inside", h.inside?.length ? h.inside.join(', ') : null],
  ].filter(f => f[2])
}
