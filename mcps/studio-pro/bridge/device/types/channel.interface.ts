/** A mixer channel strip from the surface bank, with its label (= track name). */
interface MpmChannel {
  readonly index: number;
  readonly el: HostChannelElement;
  readonly label: string;
}
