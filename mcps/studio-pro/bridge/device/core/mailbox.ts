// The bridge's only link to the outside: JSON files in a folder.
//   request.json   server → bridge   {id, op, args}   (written atomically)
//   response.json  bridge → server   {id, session, ok, result | error, ms}
//   status.json    bridge → server   {protocol, session, heartbeat, closed, ops}

class MpmMailbox {
  private readonly dir: string;

  constructor(dirUrl: string) {
    this.dir = dirUrl.slice(-1) === '/' ? dirUrl : `${dirUrl}/`;
  }

  private url(name: string): HostUrl {
    return Host.Url(this.dir + name);
  }

  /** Parsed JSON, or null when missing or half-written. Callers validate the shape. */
  read(name: string): unknown {
    let f: HostTextReader | null = null;
    try {
      if (!Host.IO.File(this.url(name)).exists()) return null;
      f = Host.IO.openTextFile(this.url(name), 'utf-8');
      if (!f) return null;
      const text = f.readLine(); // the server writes one line of JSON
      return typeof text === 'string' && text ? (JSON.parse(text.replace(/^﻿/, '')) as unknown) : null;
    } catch (_) {
      return null; // half-written: the next doorbell retries
    } finally {
      if (f) f.close();
    }
  }

  write(name: string, value: unknown): boolean {
    let f: HostTextWriter | null = null;
    try {
      f = Host.IO.createTextFile(this.url(name), 'utf-8');
      if (!f) return false;
      f.writeString(`${JSON.stringify(value)}\n`);
      return true;
    } finally {
      if (f) f.close();
    }
  }
}
