import type { LikeC4Services } from '../module'
import { GraphvizWasmAdapter, QueueGraphvizLayoter } from '@likec4/layouts'
import { GraphvizBinaryAdapter } from '@likec4/layouts/graphviz/binary'
import { isEmpty } from 'remeda'
import which from 'which'
import { logger } from '../logger'

function graphvizBinPath() {
  try {
    return which.sync('dot')
  } catch (error) {
    logger.error('Error checking for native Graphviz:', { error })
    return null
  }
}

export const ConfigurableLayouter = {
  likec4: {
    Layouter(services: LikeC4Services): QueueGraphvizLayoter {
      const autoDispose = services.shared.workspace.autoDispose
      logger.debug('Creating ConfigurableLayouter')
      const defaultGraphviz = services.likec4.Graphviz
      const layouter = autoDispose(
        new QueueGraphvizLayoter({
          graphviz: defaultGraphviz,
        }),
      )
      autoDispose(
        services.shared.workspace.ConfigurationProvider.onConfigurationSectionUpdate((update) => {
          logger.debug('Configuration update: {update}', { update })
          if (update.section !== services.LanguageMetaData.languageId) {
            logger.debug(`Ignoring configuration update as it is not for ${services.LanguageMetaData.languageId}`)
            return
          }

          try {
            const { mode, path } = update.configuration.graphviz ?? {
              mode: 'wasm',
              path: '',
            }

            if (mode !== 'wasm') {
              let binaryPath = isEmpty(path) ? graphvizBinPath() : path
              if (!isEmpty(binaryPath)) {
                layouter.changePort(autoDispose(new GraphvizBinaryAdapter(binaryPath)))
                logger.info`use graphviz binary: ${binaryPath}`
                return
              }
              logger.warn(`No Graphviz binaries found on PATH, use graphviz wasm`)
              services.shared.lsp.Connection?.window.showWarningMessage(
                'No Graphviz binaries found on PATH, set path to binaries in settings.',
              )
            }

            layouter.changePort(autoDispose(new GraphvizWasmAdapter()))
            logger.info('use graphviz wasm')
          } catch (error) {
            logger.error('Failed to update configuration', { error })
          }
        }),
      )

      return layouter
    },
  },
}
