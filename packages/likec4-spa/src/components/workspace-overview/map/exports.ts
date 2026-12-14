import type { ProjectsOverviewExports } from 'likec4:projects-overview'

/** Same formats as `WebappExportFormat` in `likec4/config` */
export type ProjectsMapExportFormat = 'png' | 'jpg' | 'dot' | 'd2' | 'mmd' | 'puml' | 'drawio'

/**
 * Image export works in the browser, so it is available when the host app gives no exports.
 */
export const defaultMapExports: ProjectsOverviewExports = {
  formats: ['png', 'jpg'],
}

/**
 * Whether the format is offered: images always, text formats only with their source.
 */
export function isExportAvailable(exports: ProjectsOverviewExports, format: ProjectsMapExportFormat): boolean {
  switch (format) {
    case 'png':
    case 'jpg':
      return true
    case 'drawio':
      return !!exports.drawioEditUrl
    case 'dot':
      return !!exports.dot
    case 'd2':
      return !!exports.d2
    case 'mmd':
      return !!exports.mmd
    case 'puml':
      return !!exports.puml
  }
}

export function availableExportFormats(exports: ProjectsOverviewExports): ProjectsMapExportFormat[] {
  return exports.formats.filter(format => isExportAvailable(exports, format))
}
