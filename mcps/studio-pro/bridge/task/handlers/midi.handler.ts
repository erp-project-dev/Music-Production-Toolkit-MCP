// Live notes via MusicPartFunctions/MusicFunctions from the TrackEdit root.
// API behavior reference: NeanderthalMan/studio-one-mcp McpTrackOps.js.
// All public beats are absolute song quarter-note beats; moveEvent takes the
// offset from the chosen part's start. Never estimate positions using BPM.

function mptMidiFailure(v: unknown): v is MptMidiFailure {
  return mptIsObject(v) && 'error' in v && typeof v.error === 'string';
}
function mptMidiNumber(v: unknown): v is number {
  return typeof v === 'number' && isFinite(v);
}

// Studio Pro stores positions as floats (bar 49 reads as 191.99999999999997):
// report them clean so 192 from the AI matches the part it read. Only float
// dust is removed: a triplet (1/3 beat) stays exact.
function mptMidiRound(v: number): number {
  const r = Math.round(v * 1000000) / 1000000;
  return Math.abs(v - r) < 0.000000001 ? r : v;
}

function mptMidiRead(context: HostTaskContext, name: unknown): MptMidiAccess | MptMidiFailure {
  if (typeof name !== 'string' || !name) return { error: 'an exact MIDI track name is required' };
  const root = context.functions ? context.functions.root : null;
  if (!root?.createIterator) return { error: 'complete live track iteration is not available' };
  const it = root.createIterator();
  if (!it?.next || !it.done) return { error: 'live track iterator is not available' };
  const matches: HostTrack[] = [];
  for (let i = 0; !it.done() && i < 10000; i++) {
    const track = it.next();
    // A folder may share its name with the one track inside it: it is never a MIDI track.
    // Studio Pro 8 flags folders with isFolder = 1, not true.
    if (!track || track.name !== name || track.isFolder === true || track.isFolder === 1) continue;
    if (matches.indexOf(track) < 0) matches.push(track);
  }
  if (!it.done()) return { error: 'track enumeration exceeded its safety limit' };
  const track = matches[0];
  if (matches.length !== 1 || !track) return { error: matches.length ? `ambiguous MIDI track: ${name}` : `no MIDI track named ${name}` };
  if (track.mediaType !== 'Music' || !track.createIterator) return { error: `${name} is not a readable instrument/MIDI track` };
  const ei = track.createIterator();
  if (!ei?.next) return { error: 'part enumeration is unavailable' };
  const events: HostMusicPart[] = [];
  for (let i = 0; i < 10000; i++) {
    const e = ei.next();
    if (!e) break;
    events.push(e);
    if (i === 9999) return { error: 'part enumeration exceeded its safety limit' };
  }
  events.sort(
    (a, b) =>
      (a.startTime && mptMidiNumber(a.startTime.musical) ? a.startTime.musical : 0) -
      (b.startTime && mptMidiNumber(b.startTime.musical) ? b.startTime.musical : 0),
  );
  const parts: MptMidiPart[] = [],
    noteEvents: HostMusicNote[][] = [];
  let count = 0;
  for (const event of events) {
    const start = event.startTime ? event.startTime.musical : undefined,
      end = event.endTime ? event.endTime.musical : undefined;
    if (
      !mptMidiNumber(start) ||
      !mptMidiNumber(end) ||
      !mptMidiNumber(event.offset) ||
      !event.createSequenceIterator ||
      typeof event.name !== 'string'
    )
      return { error: 'a part lacks readable musical bounds, offset or note iteration' };
    const ni = event.createSequenceIterator();
    if (!ni?.next || !ni.done) return { error: 'complete note iteration is unavailable' };
    const notes: MptMidiNote[] = [],
      refs: HostMusicNote[] = [];
    while (!ni.done()) {
      if (++count > 100000) return { error: 'complete MIDI snapshot exceeds 100000 notes; refusing a truncated backup' };
      const note = ni.next();
      if (!note) return { error: 'note iterator ended before reporting completion' };
      const beat = note.startTime ? note.startTime.musical : undefined,
        to = note.endTime ? note.endTime.musical : undefined;
      if (
        !mptMidiNumber(note.pitch) ||
        !mptMidiNumber(note.velocity) ||
        !mptMidiNumber(beat) ||
        !mptMidiNumber(to) ||
        note.pitch < 0 ||
        note.pitch > 127 ||
        note.velocity < 0 ||
        note.velocity > 1 ||
        to <= beat
      )
        return { error: 'a note cannot be completely read; no partial snapshot is allowed' };
      if (note.isMuted !== true && note.isMuted !== false && note.isMuted !== 0 && note.isMuted !== 1)
        return { error: 'note mute state is not readable' };
      notes.push({
        pitch: note.pitch,
        beat: mptMidiRound(beat),
        length: mptMidiRound(to - beat),
        velocity: Math.round(note.velocity * 127),
        hostVelocity: note.velocity,
        muted: note.isMuted === true || note.isMuted === 1,
        channel: mptMidiNumber(note.channel) ? note.channel : null,
      });
      refs.push(note);
    }
    const order = notes
      .map((note, i) => ({ note: note, ref: refs[i] }))
      .sort((a, b) => a.note.beat - b.note.beat || a.note.pitch - b.note.pitch || a.note.velocity - b.note.velocity);
    const sortedRefs: HostMusicNote[] = [];
    for (const n of order) if (n.ref) sortedRefs.push(n.ref);
    noteEvents.push(sortedRefs);
    parts.push({
      part: parts.length + 1,
      name: event.name,
      startBeat: mptMidiRound(start),
      endBeat: mptMidiRound(end),
      offset: mptMidiRound(event.offset),
      looped: event.loopEnabled === true || event.loopEnabled === 1 || event.isLooped === true || event.isLooped === 1,
      notes: order.map((n) => n.note),
    });
  }
  let outputPort: string | null = null;
  const ch = track.channel;
  if (mptIsObject(ch) && 'findParameter' in ch && typeof ch.findParameter === 'function') {
    const param: unknown = ch.findParameter('outputPort');
    if (mptIsObject(param) && 'string' in param && typeof param.string === 'string') outputPort = param.string;
  }
  return { track: track, events: events, noteEvents: noteEvents, state: { track: name, outputPort: outputPort, parts: parts } };
}

mptRegister('readMidi', (context, op) => {
  const before = mptMidiRead(context, op.track);
  return mptMidiFailure(before) ? before : { state: before.state, stateJson: JSON.stringify(before.state) };
});

function mptMidiClose(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.0000001;
}
function mptMidiSameNotes(
  actual: readonly MptMidiNote[],
  expected: readonly {
    pitch: number;
    beat: number;
    length: number;
    velocity: number;
    muted?: boolean;
    channel?: number | null;
    hostVelocity?: number;
  }[],
): boolean {
  if (actual.length !== expected.length) return false;
  const sort = (a: { pitch: number; beat: number; velocity: number }, b: { pitch: number; beat: number; velocity: number }) =>
    a.beat - b.beat || a.pitch - b.pitch || a.velocity - b.velocity;
  const aa = actual.slice().sort(sort),
    bb = expected.slice().sort(sort);
  return aa.every((a, i) => {
    const b = bb[i];
    return (
      !!b &&
      a.pitch === b.pitch &&
      mptMidiClose(a.beat, b.beat) &&
      mptMidiClose(a.length, b.length) &&
      a.velocity === b.velocity &&
      a.muted === (b.muted === true) &&
      (b.channel === undefined || a.channel === b.channel) &&
      (b.hostVelocity === undefined || mptMidiClose(a.hostVelocity, b.hostVelocity))
    );
  });
}

mptRegister('writeMidi', (context, op) => {
  const before = mptMidiRead(context, op.track);
  if (mptMidiFailure(before)) return before;
  if (typeof op.expectedState !== 'string' || JSON.stringify(before.state) !== op.expectedState)
    return { error: 'live MIDI or routing changed since inspection; read the track again' };
  const kind = op.operation,
    start = op.startBeat,
    end = op.endBeat;
  if (
    (kind !== 'create-part' && kind !== 'replace-part' && kind !== 'add-notes' && kind !== 'replace-range') ||
    !mptMidiNumber(start) ||
    !mptMidiNumber(end) ||
    start < 0 ||
    end <= start ||
    typeof op.dryRun !== 'boolean'
  )
    return { error: 'operation, explicit musical range and dryRun are required' };
  const replacing = kind === 'replace-part' || kind === 'replace-range';
  const raw = op.notes;
  if (!Array.isArray(raw) || raw.length > 100000) return { error: 'a bounded, explicit note list is required' };
  const list: readonly unknown[] = raw;
  const notes: { pitch: number; beat: number; length: number; velocity: number }[] = [];
  for (const n of list) {
    if (
      !mptIsObject(n) ||
      !('pitch' in n) ||
      !('beat' in n) ||
      !('length' in n) ||
      !('velocity' in n) ||
      !mptMidiNumber(n.pitch) ||
      Math.floor(n.pitch) !== n.pitch ||
      n.pitch < 0 ||
      n.pitch > 127 ||
      !mptMidiNumber(n.beat) ||
      !mptMidiNumber(n.length) ||
      n.length <= 0 ||
      !mptMidiNumber(n.velocity) ||
      Math.floor(n.velocity) !== n.velocity ||
      n.velocity < 1 ||
      n.velocity > 127 ||
      n.beat < start ||
      n.beat + n.length > end + 0.0000001
    )
      return { error: 'every note must have valid pitch/velocity and fit in the requested absolute beat range' };
    notes.push({ pitch: n.pitch, beat: n.beat, length: n.length, velocity: n.velocity });
  }
  const f = context.functions,
    root = f ? f.root : null;
  const mf = root?.createFunctions ? root.createFunctions('MusicFunctions') : null;
  const mp = root?.createFunctions ? root.createFunctions('MusicPartFunctions') : null;
  if (
    !f ||
    !mf?.createEvent ||
    !mf.insertEvent ||
    !mf.modifyPitch ||
    !mf.modifyVelocity ||
    !mf.resizeEvent ||
    !mf.moveEvent ||
    !mf.muteEvent
  )
    return { error: 'live note creation/editing functions are unavailable' };
  let part: HostMusicPart | null = null,
    index = -1;
  let kept: MptMidiNote[] = [],
    removed: HostMusicNote[] = [];
  if (kind === 'create-part') {
    if (typeof op.partName !== 'string' || !op.partName.trim() || !mp || !mp.addMusicPart || !f.newMediaTime || !f.renameEvent)
      return { error: 'new parts need a name, musical time creation and addMusicPart/renameEvent support' };
    if (before.state.parts.some((p) => p.startBeat < end && p.endBeat > start))
      return { error: 'a MIDI part already overlaps the requested range; choose it explicitly instead of layering a duplicate' };
  } else {
    if (!mptMidiNumber(op.part) || Math.floor(op.part) !== op.part) return { error: 'an explicit 1-based part number is required' };
    index = op.part - 1;
    const info = before.state.parts[index];
    part = before.events[index] || null;
    if (!part || !info) return { error: 'the selected MIDI part no longer exists' };
    if (info.looped)
      return {
        error:
          'editing a looped part is not supported safely; in Studio Pro turn off the part loop (or bounce/merge the part) and read the track again',
      };
    if (part.timeFormat !== 2)
      return { error: 'the part does not use musical beat time; set its timebase to beats in Studio Pro and read the track again' };
    if (start < info.startBeat || end > info.endBeat) return { error: 'edit range must remain inside the explicit part' };
    if (kind === 'replace-part' && (start !== info.startBeat || end !== info.endBeat))
      return { error: 'replace-part requires the complete explicit part bounds' };
    if (!f.makeIndependent) return { error: 'independent-part editing is unavailable; refusing to affect shared copies' };
    if (replacing && !mf.deleteEvent) return { error: 'note deletion is unavailable' };
    if (
      replacing &&
      info.notes.some(
        (n) => (n.beat < start && n.beat + n.length > start + 0.0000001) || (n.beat < end && n.beat + n.length > end + 0.0000001),
      )
    )
      return { error: 'a note crosses the replacement range boundary' };
    for (let i = 0; i < info.notes.length; i++) {
      const refs = before.noteEvents[index];
      const n = info.notes[i],
        ref = refs ? refs[i] : null;
      if (!n || !ref) return { error: 'note references are incomplete' };
      if (replacing && n.beat >= start && n.beat < end) removed.push(ref);
      else kept.push(n);
    }
  }
  const combined: {
    pitch: number;
    beat: number;
    length: number;
    velocity: number;
    muted?: boolean;
    channel?: number | null;
    hostVelocity?: number;
  }[] = [...kept, ...notes.map((n) => ({ ...n, muted: false }))];
  const totalAfter = before.state.parts.reduce((n, p) => n + p.notes.length, 0) - removed.length + notes.length;
  if (totalAfter > 100000) return { error: 'result would exceed the complete snapshot limit of 100000 notes; nothing was edited' };
  const sorted = combined.slice().sort((a, b) => a.beat - b.beat);
  const pitchEnds: { [pitch: string]: number } = {};
  for (const n of sorted) {
    const key = String(n.pitch),
      lastEnd = pitchEnds[key];
    if (lastEnd !== undefined && n.beat < lastEnd - 0.0000001)
      return { error: 'the resulting part contains duplicate/overlapping triggers' };
    pitchEnds[key] = n.beat + n.length;
  }
  if (!f.beginMultiple || !f.endMultiple || !f.isJournalEnabled || f.isJournalEnabled() !== 1)
    return { error: 'an enabled undo transaction is required for a single MIDI commit' };
  if (op.dryRun) return { ok: true, confirmed: false, dryRun: true, state: before.state };
  // The device wrote and verified a complete snapshot before invoking this task.
  if (typeof op.backupFile !== 'string' || !/^midi-backup-[a-f0-9]+\.json$/.test(op.backupFile))
    return { error: 'a verified MIDI backup is required' };
  const backup = mptRead(op.backupFile);
  if (!mptIsObject(backup) || !('stateJson' in backup) || backup.stateJson !== op.expectedState)
    return { error: 'the recovery snapshot is missing or differs from the live precondition' };
  // Allocate the complete detached note list BEFORE any song content changes.
  const prepared: HostMusicNote[] = [];
  const oldImmediate = mf.executeImmediately;
  try {
    mf.executeImmediately = true;
    for (let i = 0; i < notes.length; i++) {
      const event = mf.createEvent('Note');
      if (!event) return { error: 'could not prepare the complete note batch; MIDI was not changed' };
      prepared.push(event);
    }
  } finally {
    mf.executeImmediately = oldImmediate;
  }
  f.beginMultiple('MPM MIDI batch');
  let transactionOpen = true;
  try {
    let failure: string | null = null;
    try {
      mf.executeImmediately = true;
      if (kind === 'create-part') {
        if (!mp?.addMusicPart || !f.newMediaTime || !f.renameEvent || typeof op.partName !== 'string')
          return { error: 'part functions disappeared before creation' };
        const from = f.newMediaTime(),
          to = f.newMediaTime();
        if (!from || !to || !mptMidiNumber(from.musical) || !mptMidiNumber(to.musical))
          return { error: 'musical MediaTime is unavailable' };
        from.musical = start;
        to.musical = end;
        if (!mptMidiClose(from.musical, start) || !mptMidiClose(to.musical, end))
          return { error: 'musical part bounds were not confirmed' };
        const oldPartImmediate = mp.executeImmediately;
        try {
          mp.executeImmediately = true;
          part = mp.addMusicPart(from, to, before.track);
        } finally {
          mp.executeImmediately = oldPartImmediate;
        }
        if (!part) failure = 'Studio Pro did not create the MIDI part';
        else {
          f.renameEvent(part, op.partName);
          if (part.timeFormat !== 2) failure = 'the new part does not use musical beat time; inspect the created part before retrying';
        }
      } else if (part && f.makeIndependent) {
        f.makeIndependent(part);
        // Refresh both part and notes after detaching shared storage.
        const independent = mptMidiRead(context, op.track);
        if (mptMidiFailure(independent) || JSON.stringify(independent.state) !== op.expectedState)
          failure = 'part content changed while making an independent copy; inspect the song';
        else {
          part = independent.events[index] || null;
          removed = [];
          const info = independent.state.parts[index],
            refs = independent.noteEvents[index];
          if (info && refs)
            for (let i = 0; i < info.notes.length; i++) {
              const n = info.notes[i],
                ref = refs[i];
              if (n && ref && replacing && n.beat >= start && n.beat < end) removed.push(ref);
            }
        }
      }
      if (!failure && part) {
        for (const old of removed) if (mf.deleteEvent) mf.deleteEvent(old);
        const partStart = part.startTime ? part.startTime.musical : undefined;
        if (!mptMidiNumber(partStart)) failure = 'created/selected part has no readable musical start';
        else
          for (let i = 0; i < notes.length; i++) {
            const n = notes[i],
              note = prepared[i];
            if (!n || !note) {
              failure = 'prepared note batch is incomplete';
              break;
            }
            mf.insertEvent(part, note);
            mf.modifyPitch(note, n.pitch);
            mf.modifyVelocity(note, n.velocity / 127);
            if (mf.freezeVelocity) mf.freezeVelocity(note);
            mf.resizeEvent(note, n.length);
            mf.moveEvent(note, n.beat - partStart);
            // A trimmed part (offset != 0) shifts its content: correct once by the
            // position Studio Pro reports, the same one fender_read_midi returns.
            const placed = note.startTime ? note.startTime.musical : undefined;
            if (mptMidiNumber(placed) && !mptMidiClose(placed, n.beat)) mf.moveEvent(note, n.beat - partStart + (n.beat - placed));
            const final = note.startTime ? note.startTime.musical : undefined;
            if (!mptMidiNumber(final) || !mptMidiClose(final, n.beat)) {
              failure = 'Studio Pro did not place a note at its requested beat; nothing was kept';
              break;
            }
            mf.muteEvent(note, false);
          }
      }
    } finally {
      mf.executeImmediately = oldImmediate;
    }
    const after = mptMidiRead(context, op.track);
    if (mptMidiFailure(after))
      return {
        ok: false,
        confirmed: false,
        dryRun: false,
        failure: `MIDI may have changed but read-back failed: ${after.error}`,
        state: before.state,
      };
    const target =
      kind === 'create-part'
        ? after.state.parts.find((p) => mptMidiClose(p.startBeat, start) && mptMidiClose(p.endBeat, end) && p.name === op.partName)
        : after.state.parts[index];
    if (!failure && (!target || !mptMidiSameNotes(target.notes, combined)))
      failure = 'Studio Pro note read-back does not match the requested result; inspect the song or recover from backup';
    const originalTarget = before.state.parts[index];
    if (
      !failure &&
      target &&
      originalTarget &&
      (target.name !== originalTarget.name ||
        !mptMidiClose(target.startBeat, originalTarget.startBeat) ||
        !mptMidiClose(target.endBeat, originalTarget.endBeat) ||
        target.offset !== originalTarget.offset ||
        target.looped !== originalTarget.looped)
    )
      failure = "the target part's bounds or properties changed unexpectedly";
    if (!failure && after.state.outputPort !== before.state.outputPort)
      failure = 'instrument routing changed during the edit; inspect the song';
    const originalOther = before.state.parts.filter((_, i) => kind === 'create-part' || i !== index);
    const afterOther = after.state.parts.filter((p) => p !== target).map((p) => ({ ...p, part: 0 }));
    if (!failure && JSON.stringify(originalOther.map((p) => ({ ...p, part: 0 }))) !== JSON.stringify(afterOther))
      failure = 'another part changed during editing; inspect the song and use the recovery snapshot';
    f.endMultiple(!!failure);
    transactionOpen = false;
    const persisted = mptMidiRead(context, op.track);
    if (mptMidiFailure(persisted))
      return {
        ok: false,
        confirmed: false,
        dryRun: false,
        failure: 'could not read the final transaction result; inspect the recovery snapshot',
        state: after.state,
      };
    if (failure) {
      const restored = JSON.stringify(persisted.state) === op.expectedState;
      return {
        ok: false,
        confirmed: false,
        dryRun: false,
        state: persisted.state,
        rolledBack: restored,
        failure:
          failure +
          (restored ? '; batch cancelled and original MIDI restored' : '; rollback was not confirmed: inspect the recovery snapshot'),
      };
    }
    if (JSON.stringify(persisted.state) !== JSON.stringify(after.state))
      return {
        ok: false,
        confirmed: false,
        dryRun: false,
        state: persisted.state,
        failure: 'MIDI changed when committing the transaction; inspect the song',
      };
    return { ok: true, confirmed: true, dryRun: false, state: persisted.state, failure: null };
  } finally {
    if (transactionOpen) f.endMultiple(true);
  }
});
