import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const SITE_URL = 'https://galleyhugo.com';
// share images, in the site's look: the dotted globe centred, so Google's square crop lands on it
const OG_VERSION = 5;
const OG_IMAGE = {
  fr: `${SITE_URL}/og/galleyhugo-fr.jpg?v=${OG_VERSION}`,
  en: `${SITE_URL}/og/galleyhugo-en.jpg?v=${OG_VERSION}`,
};
const OG_SQUARE = `${SITE_URL}/og/galleyhugo-square.jpg?v=${OG_VERSION}`;
const OG_ALT = {
  fr: 'Hugo Galley, développeur logiciel & DevOps : son nom sur un globe en points, sur fond spatial',
  en: 'Hugo Galley, software developer & DevOps: his name over a dotted globe, against a space background',
};

const PROJECT_SCHEMAS = {
  '/cartography': { name: 'Cartography', langs: ['.NET', 'Blazor', 'C#'], repo: null },
  '/gmail-ai-sort': { name: 'Gmail AI Sort', langs: ['Python'], repo: null },
  '/sync-crd-crm': { name: 'SyncCRD2CRM', langs: ['.NET', 'Blazor', 'C#'], repo: null },
  '/phantom': { name: 'Phantom', langs: ['Python', 'JavaScript'], repo: 'https://github.com/Hugo-Galley' },
  '/easyworkenv': { name: 'EasyWorkEnv', langs: ['Python'], repo: 'https://github.com/Hugo-Galley/EasyWorkEnv' },
  '/numera': { name: 'Numera', langs: ['Python', 'React', 'Docker'], repo: 'https://github.com/Hugo-Galley/numera' },
  '/clean-feed': { name: 'Clean Feed', langs: ['JavaScript', 'WebExtensions'], repo: 'https://github.com/Hugo-Galley/clean-feed' },
};

const SEO_TRANSLATIONS = {
  fr: {
    '/': {
      title: 'Hugo Galley — Développeur Logiciel | Portfolio',
      description: 'Hugo Galley — Développeur logiciel & DevOps chez AXA, étudiant à l’EPSI Paris. C#, .NET, DevOps. Découvrez mes projets open-source et mes expériences professionnelles.',
    },
    '/cartography': {
      title: 'Cartography | Projet .NET Blazor - Hugo Galley',
      description: 'Projet Cartography : application .NET et Blazor pour cartographier et rechercher les serveurs d\'entreprise.',
    },
    '/gmail-ai-sort': {
      title: 'Gmail AI Sort | Projet IA Python - Hugo Galley',
      description: 'Projet IA en Python pour trier automatiquement les emails Gmail avec un modèle de langage.',
    },
    '/sync-crd-crm': {
      title: 'SyncCRD2CRM | Projet .NET Dynamics 365 - Hugo Galley',
      description: 'Service de synchronisation entre CRD interne et CRM Dynamics 365 avec interface de mapping.',
    },
    '/phantom': {
      title: 'Phantom | Messagerie sécurisée - Hugo Galley',
      description: 'Projet de messagerie sécurisée avec chiffrement de bout en bout, inspiré de Signal et WhatsApp.',
    },
    '/easyworkenv': {
      title: 'EasyWorkEnv | Package Python - Hugo Galley',
      description: 'Package Python pour gérer facilement les variables d\'environnement avec une API simple.',
    },
    '/clean-feed': {
      title: 'Clean Feed | Extension Firefox et Chrome - Hugo Galley',
      description: 'Clean Feed : extension open source qui masque les Shorts YouTube et les parties addictives d\'Instagram (fil, Explorer, Reels).',
    },
    '/numera': {
      title: 'Numera | Budget auto-hébergé - Hugo Galley',
      description: 'Numera : application auto-hébergée de suivi de budget, d\'épargne et d\'investissements (FastAPI, React, SQLite, Docker).',
    },
    '/wrapped': {
      title: 'Wrapped 2026 | Ton année sur GitHub en cartes - Hugo Galley',
      description: 'Entre ton pseudo GitHub et revis ton année 2026 en cartes : contributions, série record, lignes écrites, langages, heures de code et projet de l\'année.',
    },
    '/wrapped/Hugo-Galley': {
      title: 'Wrapped 2026 de Hugo Galley',
      description: 'Mon année 2026 sur GitHub en vrais chiffres : contributions, série record, lignes écrites, langages, projet de l\'année et open source.',
    },
  },
  en: {
    '/': {
      title: 'Hugo Galley — Software Developer | Portfolio',
      description: 'Hugo Galley — Software developer & DevOps at AXA, student at EPSI Paris. C#, .NET, DevOps. Explore my open-source projects and professional experience.',
    },
    '/cartography': {
      title: 'Cartography | .NET Blazor Project - Hugo Galley',
      description: 'Cartography project: .NET and Blazor application to map and search company servers.',
    },
    '/gmail-ai-sort': {
      title: 'Gmail AI Sort | AI Python Project - Hugo Galley',
      description: 'AI project in Python to automatically sort Gmail emails using a language model.',
    },
    '/sync-crd-crm': {
      title: 'SyncCRD2CRM | .NET Dynamics 365 Project - Hugo Galley',
      description: 'Synchronization service between internal CRD and Dynamics 365 CRM with mapping interface.',
    },
    '/phantom': {
      title: 'Phantom | Secure Messaging - Hugo Galley',
      description: 'Secure messaging project with end-to-end encryption, inspired by Signal and WhatsApp.',
    },
    '/easyworkenv': {
      title: 'EasyWorkEnv | Python Package - Hugo Galley',
      description: 'Python package to easily manage environment variables with a simple API.',
    },
    '/clean-feed': {
      title: 'Clean Feed | Firefox and Chrome Extension - Hugo Galley',
      description: 'Clean Feed: open source extension that hides YouTube Shorts and the addictive parts of Instagram (feed, Explore, Reels).',
    },
    '/numera': {
      title: 'Numera | Self-hosted Budget App - Hugo Galley',
      description: 'Numera: self-hosted app to track budget, savings and investments (FastAPI, React, SQLite, Docker).',
    },
    '/wrapped': {
      title: 'Wrapped 2026 | Your year on GitHub in cards - Hugo Galley',
      description: 'Enter your GitHub username and replay your 2026 in cards (page in French): contributions, longest streak, lines written, languages, coding hours and project of the year.',
    },
    '/wrapped/Hugo-Galley': {
      title: 'Wrapped 2026 of Hugo Galley',
      description: 'My 2026 on GitHub in real numbers (page in French): contributions, longest streak, lines written, languages, project of the year and open source.',
    },
  },
};

// GitHub logins ignore case: /wrapped/HUGO-galley is Hugo's page, with its own title and canonical URL.
const OWNER_PATH = '/wrapped/Hugo-Galley';
const canonicalLookup = (path) => (path.toLowerCase() === OWNER_PATH.toLowerCase() ? OWNER_PATH : path);

const WRAPPED_IMAGE = {
  url: 'https://galleyhugo.com/og/wrapped-2026.png',
  type: 'image/png',
  alt: 'Wrapped 2026 : ton année sur GitHub en cartes',
};

// Title, description, indexing and (for the Wrapped) preview image of a path (without trailing slash).
export function seoFor(path, language) {
  const seo = baseSeo(path, language);
  return /^\/wrapped(\/|$)/.test(canonicalLookup(path)) ? { ...seo, image: WRAPPED_IMAGE } : seo;
}

function baseSeo(path, language) {
  const lookupPath = canonicalLookup(path);
  const translations = SEO_TRANSLATIONS[language] || SEO_TRANSLATIONS['en'];
  // a visitor's Wrapped (/wrapped/<login>): its own title, never indexed
  const visitor = /^\/wrapped\/([^/]+)$/.exec(lookupPath);
  return translations[lookupPath] || (visitor && {
    title: `Wrapped 2026 de @${visitor[1]} - Hugo Galley`,
    description: language === 'fr'
      ? `L'année 2026 de @${visitor[1]} sur GitHub, en vrais chiffres publics.`
      : `@${visitor[1]}'s 2026 on GitHub, in real public numbers (page in French).`,
    noIndex: true,
  }) || {
    title: language === 'fr' ? 'Page introuvable | Hugo Galley' : 'Page Not Found | Hugo Galley',
    description: language === 'fr' ? 'La page demandée est introuvable.' : 'The requested page could not be found.',
    noIndex: true,
  };
}

export default function SeoManager() {
  const location = useLocation();
  const { language } = useLanguage();

  // Normalize path: strip trailing slash for translations lookup (except root '/')
  const rawPath = location.pathname;
  const normalizedPath = rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '');
  const lookupPath = canonicalLookup(normalizedPath === '/index.html' ? '/' : normalizedPath);

  // Canonical URLs on GitHub Pages should have a trailing slash for directories to avoid 301 redirects
  const canonicalPath = lookupPath === '/' ? '/' : `${lookupPath}/`;

  const seo = seoFor(lookupPath, language);

  const absoluteUrl = `${SITE_URL}${canonicalPath}`;
  const frUrl = `${SITE_URL}${canonicalPath}?lang=fr`;
  const enUrl = `${SITE_URL}${canonicalPath}?lang=en`;

  const projectSchema = PROJECT_SCHEMAS[lookupPath];
  const ogImage = seo.image?.url ?? (OG_IMAGE[language] || OG_IMAGE.fr);
  const ogAlt = seo.image?.alt ?? (OG_ALT[language] || OG_ALT.fr);
  // several aspect ratios let Google pick the best crop for each place it shows the page
  const schemaImages = [
    { '@type': 'ImageObject', url: ogImage, width: 1200, height: 630, caption: ogAlt },
    { '@type': 'ImageObject', url: OG_SQUARE, width: 1200, height: 1200, caption: ogAlt },
  ];

  const structuredData = lookupPath === '/'
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': `${SITE_URL}/#website`,
            url: `${SITE_URL}/`,
            name: 'Hugo Galley',
            alternateName: 'Hugo Galley Portfolio',
            description: seo.description,
            inLanguage: language === 'fr' ? 'fr-FR' : 'en-US',
          },
          {
            '@type': 'ProfilePage',
            '@id': `${SITE_URL}/#profilepage`,
            name: seo.title,
            description: seo.description,
            url: absoluteUrl,
            primaryImageOfPage: schemaImages[0],
            image: schemaImages,
            thumbnailUrl: OG_SQUARE,
            mainEntity: {
              '@type': 'Person',
              '@id': `${SITE_URL}/#person`,
              name: 'Hugo Galley',
              jobTitle: language === 'fr' ? 'Développeur logiciel & DevOps' : 'Software Developer & DevOps Engineer',
              description: language === 'fr'
                ? 'Développeur logiciel & DevOps chez AXA, étudiant à l’EPSI Paris, spécialisé en .NET, C# et DevOps.'
                : 'Software developer & DevOps engineer at AXA, student at EPSI Paris, specializing in .NET, C# and DevOps.',
              url: SITE_URL,
              image: OG_SQUARE,
              email: 'contact@galleyhugo.com',
              worksFor: {
                '@type': 'Organization',
                name: 'AXA',
              },
              alumniOf: {
                '@type': 'EducationalOrganization',
                name: 'EPSI Paris',
              },
              knowsAbout: ['.NET', 'C#', 'DevOps', 'Docker', 'CI/CD', 'Azure DevOps', 'Python'],
              sameAs: [
                'https://www.linkedin.com/in/hugo-galley/',
                'https://github.com/Hugo-Galley',
                'https://wiki.galleyhugo.com',
              ],
            },
            hasPart: Object.entries(PROJECT_SCHEMAS).map(([path, p]) => ({
              '@type': 'WebPage',
              name: p.name,
              url: `${SITE_URL}${path}/`,
            })),
          },
          {
            '@type': 'ItemList',
            name: language === 'fr' ? 'Navigation Projets' : 'Projects Navigation',
            itemListElement: Object.entries(PROJECT_SCHEMAS).map(([path, p], index) => ({
              '@type': 'SiteNavigationElement',
              position: index + 1,
              name: p.name,
              url: `${SITE_URL}${path}/`,
            })),
          },
        ],
      }
    : projectSchema
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: language === 'fr' ? 'Accueil' : 'Home',
                item: `${SITE_URL}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: language === 'fr' ? 'Projets' : 'Projects',
                item: `${SITE_URL}/#Projects`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: projectSchema.name,
                item: absoluteUrl,
              },
            ],
          },
          {
            '@type': 'SoftwareSourceCode',
            name: projectSchema.name,
            description: seo.description,
            url: absoluteUrl,
            programmingLanguage: projectSchema.langs,
            ...(projectSchema.repo ? { codeRepository: projectSchema.repo } : {}),
            author: {
              '@type': 'Person',
              name: 'Hugo Galley',
              url: SITE_URL,
            },
          },
        ],
      }
    : {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: seo.title,
        description: seo.description,
        url: absoluteUrl,
        primaryImageOfPage: schemaImages[0],
        image: schemaImages,
        thumbnailUrl: OG_SQUARE,
        author: {
          '@type': 'Person',
          name: 'Hugo Galley',
          url: SITE_URL,
        },
      };

  return (
    <Helmet>
      <html lang={language} />
      <title>{seo.title}</title>
      <link rel="canonical" href={absoluteUrl} />

      {/* hreflang : chaque langue pointe vers son URL dédiée */}
      <link rel="alternate" hreflang="fr" href={frUrl} />
      <link rel="alternate" hreflang="en" href={enUrl} />
      <link rel="alternate" hreflang="x-default" href={absoluteUrl} />

      <meta name="description" content={seo.description} />
      <meta name="robots" content={seo.noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'} />

      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={absoluteUrl} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:secure_url" content={ogImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:type" content={seo.image?.type ?? 'image/jpeg'} />
      <meta property="og:image:alt" content={ogAlt} />
      <meta property="og:locale" content={language === 'fr' ? 'fr_FR' : 'en_US'} />
      <meta property="og:locale:alternate" content={language === 'fr' ? 'en_US' : 'fr_FR'} />
      <meta property="og:site_name" content="Hugo Galley - Portfolio" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={ogAlt} />

      <script type="application/ld+json">
        {JSON.stringify(structuredData)}
      </script>
    </Helmet>
  );
}
