import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/*
  Projects collection. One folder per project under src/content/projects/<slug>/
  with index.md (frontmatter below) and the project's images next to it.
  Adding a project = adding a folder. See CLAUDE.md for the full guide.
*/
const projects = defineCollection({
  loader: glob({ pattern: '*/index.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      client: z.string(),
      clientPublic: z.boolean().default(true),      // false -> shown as generic ("יזם פרטי" / "רשת מסחרית")
      clientGeneric: z.string().optional(),          // text to show when clientPublic is false
      location: z.string(),
      category: z.enum(['commercial', 'hospitality', 'industrial', 'public', 'health', 'residential']),
      services: z.array(z.enum(['management', 'supervision', 'bim', 'contractor-side'])),
      bim: z.boolean().default(false),
      status: z.enum(['planning', 'active', 'completed']),
      years: z.string(),                             // "2025-2028"
      area: z.string().optional(),                   // "15,000 מ\"ר"
      scopeNote: z.string().optional(),              // "4 מבנים"
      architect: z.string().optional(),
      featured: z.boolean().default(false),
      order: z.number().default(100),
      hero: image().optional(),                      // image in the project folder
      heroVideo: z.string().optional(),              // /video/<file>.mp4 under public/
      heroPoster: image().optional(),
      gallery: z
        .array(z.object({ src: image(), kind: z.enum(['render', 'photo', 'video', 'model']).default('photo'), alt: z.string() }))
        .default([]),
      comparison: z.object({ render: image(), photo: image() }).optional(),
      summary: z.string(),
      highlights: z.array(z.string()).min(1).max(6),
      modelNote: z.string().optional(),
      draft: z.boolean().default(false),             // true -> not built
    }),
});

export const collections = { projects };

export const categoryLabels: Record<string, string> = {
  commercial: 'מסחר',
  hospitality: 'מלונאות',
  industrial: 'תעשייה ולוגיסטיקה',
  public: 'ציבורי ותיירות',
  health: 'בריאות',
  residential: 'מגורים',
};
export const serviceLabels: Record<string, string> = {
  management: 'ניהול פרויקט',
  supervision: 'פיקוח בנייה',
  bim: 'BIM',
  'contractor-side': 'ניהול מטעם קבלן',
};
export const statusLabels: Record<string, string> = {
  planning: 'בתכנון',
  active: 'בביצוע',
  completed: 'הושלם',
};
