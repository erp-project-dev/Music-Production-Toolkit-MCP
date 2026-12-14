/** A track as fender_list_tracks reports it. */
export interface TrackInfo {
  index: number;
  name: string;
  mediaType: string | null;
  isFolder: boolean;
  color: string | null;
}
