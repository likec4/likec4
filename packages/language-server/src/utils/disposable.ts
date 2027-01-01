import { type AsyncDisposable, Disposable } from 'langium'
import { logger, logWarnError } from '../logger'

type Callback = (() => void) | (() => Promise<void>)

export type AnyDisposable = Disposable | AsyncDisposable | Callback

function isDisposable(item: unknown): item is Disposable | AsyncDisposable {
  return typeof item === 'object' && item !== null && typeof (item as Disposable).dispose === 'function'
}
function toDisposable<T extends AnyDisposable>(
  item: T,
): Disposable | AsyncDisposable {
  return isDisposable(item) ? item : Disposable.create(item)
}

/**
 * Disposes items in reverse order (last registered first), errors are logged and do not stop the rest
 */
async function disposeAll(items: ReadonlyArray<Disposable | AsyncDisposable>): Promise<void> {
  for (const item of items.toReversed()) {
    try {
      await item.dispose()
    } catch (e) {
      logWarnError(e)
    }
  }
}

export abstract class ADisposable implements AsyncDisposable {
  protected toDispose: Set<Disposable | AsyncDisposable> = new Set()
  protected isDisposed: boolean = false

  /**
   * Register disposables that will be disposed when this instance is disposed.
   * If the instance is already disposed, they are disposed immediately.
   * Returns the given disposables.
   */
  onDispose<T extends AnyDisposable>(disposable: T): T
  onDispose<T extends readonly [AnyDisposable, AnyDisposable, ...AnyDisposable[]]>(...disposable: T): T
  onDispose(...disposables: AnyDisposable[]) {
    if (this.isDisposed) {
      // Registration may come late (e.g. from `onNextTick`), release immediately, otherwise it leaks
      logger.warn(`Instance already disposed ${this.constructor.name}, disposing late registration immediately`)
      void disposeAll(disposables.map(toDisposable))
    } else {
      for (const item of disposables) {
        this.toDispose.add(toDisposable(item))
      }
    }
    if (disposables.length === 1) {
      return disposables[0] as any
    }
    return disposables as any
  }

  async dispose(): Promise<void> {
    if (this.isDisposed) {
      logger.warn(`Instance already disposed ${this.constructor.name}`)
      return
    }
    this.isDisposed = true
    const toDispose = [...this.toDispose]
    this.toDispose.clear()
    await disposeAll(toDispose)
  }
}

export class GlobalDisposable extends ADisposable {
}

/**
 * Base class for services that are disposed together with the language services.
 *
 * On creation the instance registers itself in the shared `workspace.Disposables`,
 * so there is no need to call `dispose` of each service explicitly.
 * Use {@link onDispose} to add resources that the service must release.
 */
export class AutoDispose extends ADisposable {
  constructor(sharedservices: { workspace: { autoDispose: ADisposable['onDispose'] } }) {
    super()
    sharedservices.workspace.autoDispose(this)
  }
}
