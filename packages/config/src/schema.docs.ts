import z from 'zod'

const DocsPattern = z
  .string()
  .nonempty('Docs pattern cannot be empty')
  .refine(
    pattern => !/^[\\/]|^[A-Za-z]:|:\/\//.test(pattern) && !pattern.split(/[\\/]/).includes('..'),
    'Docs pattern must be inside the project folder (no leading slash, drive letter, protocol or "..")',
  )
  .refine(
    pattern => !/^!(?!\()/.test(pattern),
    'Docs pattern cannot be negated, use "exclude" of the project',
  )

export const DocsConfigSchema = z
  .strictObject({
    include: z.array(DocsPattern)
      .default(['docs/**/*.md'])
      .meta({
        description: [
          'Patterns of the markdown files, relative to the project folder.',
          'Only files with the ".md" extension are taken.',
          'Defaults to ["docs/**/*.md"].',
        ].join('\n'),
      }),
  })
  .meta({
    id: 'DocsConfig',
    description: [
      'Markdown docs of the project, indexed with their links to elements and views.',
      'Use an empty object to include the "docs" folder. Without this option the project has no docs.',
      'A generated website contains the full texts of the docs, and their images.',
    ].join('\n'),
  })

export type DocsConfig = z.infer<typeof DocsConfigSchema>
