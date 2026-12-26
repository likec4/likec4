import { styled } from '@likec4/styles/jsx'

export const FactList = styled('dl', {
  base: {
    margin: '0',
    display: 'grid',
    gridTemplateColumns: '[minmax(64px, max-content) minmax(0, 1fr)]',
    columnGap: '3',
    rowGap: '1.5',
    alignItems: 'baseline',
    '& dd': { margin: '0', minWidth: '0' },
  },
})

export const Section = styled('section', {
  base: {
    marginBottom: '4',
  },
})

export const SectionTitle = styled('h2', {
  base: {
    // no browser margin above: inside a padded box (a stat) it would not collapse
    marginTop: '0',
    textStyle: 'caption',
    color: 'text.dimmed',
    marginBottom: '1',
  },
})
