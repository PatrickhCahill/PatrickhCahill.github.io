import { z } from 'zod'
import { THEMES } from '../constants'
import { assetSchema, heroSchema, httpUrlSchema, sectionsSchema, siteSchema } from './config-schema'

const dateSchema = z
  .string()
  .regex(/^\d{4}(?:-\d{1,2}(?:-\d{1,2})?)?$/, 'Dates must use YYYY, YYYY-MM or YYYY-MM-DD')

const stringListSchema = z.array(z.string())

/** Empty strings mean "not provided" so a blank field never breaks the build */
const emptyStringSchema = z.string().trim().length(0).transform(() => undefined)
const linkSchema = z.union([httpUrlSchema, emptyStringSchema]).optional()
const optionalAssetSchema = z.union([assetSchema, emptyStringSchema]).optional()
const legacyDecoration = z.string().optional().describe('Legacy metadata accepted for migration; does not change the theme presentation.')

const publicationStatuses = [
  'published',
  'accepted',
  'submitted',
  'preprint',
  'in-preparation',
] as const
const talkTypes = [
  'invited',
  'contributed',
  'seminar',
  'poster',
  'outreach',
] as const

const arxivIdSchema = z
  .string()
  .trim()
  .regex(/^(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})(?:v\d+)?$/i, 'Use an arXiv identifier such as 2401.01234 or math/0601001, without the arxiv.org address')
const doiSchema = z
  .string()
  .trim()
  .regex(/^10\.\d{4,9}\/\S+$/, 'Use a DOI such as 10.1000/xyz123, without the doi.org address')

export const publicationSchema = z.strictObject({
  name: z.string().describe('Title of the paper.'),
  authors: stringListSchema.optional().describe('Every author in order, including you, e.g. ["A. Coauthor", "P. H. Cahill"]. Your name is highlighted when an entry shares your surname and first initial.'),
  status: z.enum(publicationStatuses).optional().describe('published, accepted, submitted, preprint or in-preparation.'),
  publisher: z.string().optional().describe('Journal, proceedings or other venue.'),
  releaseDate: dateSchema.optional(),
  url: linkSchema.describe('Main link for the title, such as the journal page.'),
  arxiv: z.union([arxivIdSchema, emptyStringSchema]).optional().describe('arXiv identifier, e.g. 2401.01234.'),
  doi: z.union([doiSchema, emptyStringSchema]).optional().describe('DOI without the https://doi.org/ prefix.'),
  pdf: optionalAssetSchema.describe('A PDF address, or a file in public/ such as /papers/paper.pdf.'),
  summary: z.string().optional(),
})

export const talkSchema = z.strictObject({
  title: z.string(),
  event: z.string().optional().describe('Conference, workshop or seminar series. Leave out if unknown.'),
  date: dateSchema,
  location: z.string().optional(),
  type: z.enum(talkTypes).optional().describe('invited, contributed, seminar, poster or outreach.'),
  authors: stringListSchema.optional().describe('Presenters and co-authors in order, including you.'),
  summary: z.string().optional().describe('A sentence or two on what it shows.'),
  url: linkSchema.describe('Event page.'),
  slides: optionalAssetSchema.describe('Slides address, or a file in public/ such as /talks/slides.pdf.'),
  pdf: optionalAssetSchema.describe('A poster or handout PDF, or a file in public/ such as /research/poster.pdf.'),
  video: linkSchema,
  image: optionalAssetSchema.describe('A preview shown beside the entry, such as the first page of a poster.'),
})

const profileSchema = z.strictObject({
  icon: z.string(),
  network: z.string(),
  username: z.string(),
  url: httpUrlSchema,
})

const coloredItemSchema = z.strictObject({
  emoji: legacyDecoration,
  text: z.string(),
  color: legacyDecoration,
})

const aboutSchema = z.strictObject({
  personalInfo: z
    .array(
      z.strictObject({
        emoji: legacyDecoration,
        label: z.string(),
        value: z.string().describe('Shown as written. Leave empty to hide the fact.'),
        url: linkSchema.describe('Optional link for the value.'),
        color: legacyDecoration,
      }),
    )
    .default([]),
  traits: z.array(coloredItemSchema).default([]),
  highlights: z.array(coloredItemSchema).default([]),
  quote: z
    .strictObject({
      text: z.string(),
      emoji: legacyDecoration,
      values: z
        .array(
          z.strictObject({
            emoji: legacyDecoration,
            label: z.string(),
            color: legacyDecoration,
          }),
        )
        .default([]),
    })
    .optional(),
  /** Legacy field still present in some cv.json files */
  tags: z
    .array(
      z.strictObject({
        icon: z.string(),
        text: z.string(),
      }),
    )
    .optional()
    .describe('Legacy tags accepted for migration; use traits, highlights or personalInfo for visible content.'),
})

const basicsSchema = z.strictObject({
  name: z.string().trim().min(1),
  label: z.string().trim().min(1),
  image: optionalAssetSchema,
  email: z.email().optional(),
  phone: z.string().optional(),
  url: linkSchema,
  summary: z.string().optional(),
  theme: z.enum(THEMES).default('red'),
  location: z
    .strictObject({
      address: z.string().optional(),
      postalCode: z.string().optional(),
      city: z.string().optional(),
      countryCode: z.string().optional(),
      region: z.string().optional(),
    })
    .optional(),
  profiles: z.array(profileSchema).default([]),
  beian: z
    .strictObject({
      mint: z.string().optional(),
      police: z.string().optional(),
    })
    .optional(),
  about: aboutSchema.optional(),
})

export const workSchema = z.strictObject({
  name: z.string(),
  position: z.string(),
  location: z.string().optional(),
  location_type: z.string().optional(),
  url: linkSchema,
  startDate: dateSchema,
  endDate: dateSchema.nullish(),
  summary: z.union([
    z.string(),
    stringListSchema,
  ]).optional(),
  highlights: stringListSchema.optional(),
  responsibilities: stringListSchema.optional(),
  achievements: stringListSchema.optional(),
  skills: z.record(z.string(), z.string()).optional(),
})

const educationSchema = z.strictObject({
  institution: z.string(),
  area: z.string(),
  studyType: z.string(),
  url: linkSchema,
  startDate: dateSchema,
  endDate: dateSchema.nullish(),
  score: z.string().optional(),
  courses: stringListSchema.optional(),
  thesis: z.string().optional().describe('Thesis title, such as an honours or doctoral thesis.'),
  supervisors: stringListSchema.optional().describe('Supervisor names, shown in listed order. Leave empty to hide.'),
})

const certificateSchema = z.strictObject({
  name: z.string(),
  date: dateSchema,
  issuer: z.string(),
  url: linkSchema,
})

const skillSchema = z.strictObject({
  name: z.string(),
  icon: z.string(),
  level: z.string().optional(),
  category: z.string().optional(),
  keywords: stringListSchema.optional(),
})

/** Interactive figures a showcase entry can show in place of its image. */
const figureIds = ['change', 'structure', 'interaction'] as const

export type FigureId = typeof figureIds[number]

const projectSchema = z.strictObject({
  name: z.string(),
  description: z.string(),
  isActive: z.boolean().optional(),
  highlights: stringListSchema.optional(),
  url: optionalAssetSchema.describe('The main link: a web address, or a file in public/ such as /research/poster.pdf.'),
  github: linkSchema,
  figure: z.enum(figureIds).optional().describe('An interactive figure shown in place of the image. change: a slow variable driven by Lorenz-63 against its Ornstein–Uhlenbeck limit as ε shrinks. structure: Lorenz-63 with σ and β fixed as ρ moves, comparing long-run histograms of x and the top Lyapunov exponent. interaction: voters alone against voters with two parties as the noise grows.'),
  image: z
    .strictObject({
      url: assetSchema,
      position: z.enum(['background', 'container']).optional(),
      dark: optionalAssetSchema,
    })
    .optional(),
})

export const cvSchema = z.strictObject({
  $schema: z.string().optional(),
  site: siteSchema,
  hero: heroSchema,
  sections: sectionsSchema,
  ui: z.record(z.string(), z.string()).default({}),
  basics: basicsSchema,
  work: z.array(workSchema).default([]),
  volunteer: z
    .array(
      z.strictObject({
        organization: z.string(),
        position: z.string(),
        url: linkSchema,
        startDate: dateSchema,
        endDate: dateSchema.nullish(),
        summary: z.string().optional(),
        highlights: stringListSchema.optional(),
      }),
    )
    .default([]),
  education: z.array(educationSchema).default([]),
  awards: z
    .array(
      z.strictObject({
        title: z.string(),
        date: dateSchema.optional().describe('When it was awarded. Leave out if unknown.'),
        awarder: z.string(),
        summary: z.string().optional(),
      }),
    )
    .default([]),
  certificates: z.array(certificateSchema).default([]),
  publications: z.array(publicationSchema).default([]),
  talks: z.array(talkSchema).default([]),
  skills: z.array(skillSchema).default([]),
  languages: z
    .array(
      z.strictObject({
        language: z.string(),
        fluency: z.string(),
      }),
    )
    .default([]),
  interests: z
    .array(
      z.strictObject({
        name: z.string(),
        keywords: stringListSchema.optional(),
        summary: z.string().optional().describe('A short line beside the name, such as a favourite piece or a project title.'),
        url: linkSchema.describe('Where the summary links to, such as a side project or a recording.'),
      }),
    )
    .default([]),
  references: z
    .array(
      z.strictObject({
        name: z.string(),
        reference: z.string(),
      }),
    )
    .default([]),
  projects: z.array(projectSchema)
    .refine(projects => new Set(projects.flatMap(project => project.figure ?? [])).size === projects.filter(project => project.figure).length, {
      message: 'Each figure can appear in only one project: its slider and drawing share ids on the page.',
    })
    .default([]),
})

export type Skill = z.infer<typeof skillSchema>
