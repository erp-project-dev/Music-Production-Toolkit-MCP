// Results inside the bridge: never thrown, always returned.

interface MpmFailure {
  readonly mpmError: string;
}
type MpmResult<T> = T | MpmFailure;
