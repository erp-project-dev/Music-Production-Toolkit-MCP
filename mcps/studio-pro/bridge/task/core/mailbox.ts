// The task's side of the mailbox: task-request.json in, task-result.json out.

function mptUrl(name: string): HostUrl {
  return Host.Url(MpmTaskConfig.mailbox + name);
}

function mptRead(name: string): unknown {
  if (!Host.IO.File(mptUrl(name)).exists()) return null;
  const f = Host.IO.openTextFile(mptUrl(name), 'utf-8');
  if (!f) return null;
  const text = f.readLine();
  f.close();
  if (typeof text !== 'string' || !text) return null;
  try {
    return JSON.parse(text.replace(/^﻿/, '')) as unknown;
  } catch (_) {
    return null;
  }
}

function mptWrite(name: string, value: unknown): void {
  const f = Host.IO.createTextFile(mptUrl(name), 'utf-8');
  if (!f) return;
  f.writeString(`${JSON.stringify(value)}\n`);
  f.close();
}
