// External portal search links. These are search URLs on real portals built
// from the user's own query - not job listings. Applying happens on the portal.
export function externalSearchLinks({ q = '', location = '' } = {}) {
  const query = (q || 'fresher').trim();
  const loc = (location || '').trim();
  const enc = encodeURIComponent;
  const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [
    {
      name: 'Internshala',
      note: 'Fresher jobs & internships in India',
      url: `https://internshala.com/jobs/${slug(query)}-jobs${loc ? `-in-${slug(loc)}` : ''}/`,
    },
    {
      name: 'Naukri',
      note: 'Large Indian job portal',
      url: `https://www.naukri.com/${slug(query)}-jobs${loc ? `-in-${slug(loc)}` : ''}`,
    },
    {
      name: 'Indeed',
      note: 'Job search across companies',
      url: `https://in.indeed.com/jobs?q=${enc(query)}${loc ? `&l=${enc(loc)}` : ''}`,
    },
    {
      name: 'LinkedIn',
      note: 'Jobs + professional network',
      url: `https://www.linkedin.com/jobs/search/?keywords=${enc(query)}${loc ? `&location=${enc(loc)}` : ''}`,
    },
    {
      name: 'Wellfound',
      note: 'Startup jobs',
      url: `https://wellfound.com/jobs?q=${enc(query)}`,
    },
  ];
}
