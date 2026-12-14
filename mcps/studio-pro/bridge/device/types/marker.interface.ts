interface MpmMarkerPosition extends HostValueParam {
  setValue(value: number, notify: boolean): void;
  fromString(value: string): unknown;
}

interface MpmMarkerContext {
  position: MpmMarkerPosition;
  play: HostValueParam;
  record: HostValueParam;
  document: HostDocument;
}

interface MpmLiveMarker {
  number: number;
  seconds: number;
  position: string;
}
