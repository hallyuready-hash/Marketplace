"use client";

import { useMemo, useState } from "react";
import { VERSIONS } from "@/lib/constants";

type G = { id: number; name: string };
type M = { id: number; groupId: number; name: string };
type A = { id: number; groupId: number; title: string; year: number | null };

/** Sélecteurs liés groupe → membre → album → version */
export default function CatalogPicker({
  groups,
  members,
  albums,
  required = false,
  withVersion = true,
  defaults,
}: {
  groups: G[];
  members: M[];
  albums: A[];
  required?: boolean;
  withVersion?: boolean;
  defaults?: { groupId?: number; memberId?: number; albumId?: number };
}) {
  const [groupId, setGroupId] = useState<number | "">(defaults?.groupId ?? "");
  const ms = useMemo(() => members.filter((m) => m.groupId === groupId), [members, groupId]);
  const as = useMemo(() => albums.filter((a) => a.groupId === groupId), [albums, groupId]);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="groupId">Groupe{required ? " *" : ""}</label>
        <select
          id="groupId"
          name="groupId"
          className="field"
          required={required}
          value={groupId}
          onChange={(e) => setGroupId(e.target.value ? Number(e.target.value) : "")}
        >
          <option value="">— Choisir —</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="memberId">Membre</label>
        <select id="memberId" name="memberId" className="field" disabled={!groupId} defaultValue={defaults?.memberId ?? ""} key={`m${groupId}`}>
          <option value="">Tous / groupe</option>
          {ms.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="albumId">Album / ère</label>
        <select id="albumId" name="albumId" className="field" disabled={!groupId} defaultValue={defaults?.albumId ?? ""} key={`a${groupId}`}>
          <option value="">Tous les albums</option>
          {as.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title}{a.year ? ` (${a.year})` : ""}
            </option>
          ))}
        </select>
      </div>
      {withVersion && (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="version">Version</label>
          <select id="version" name="version" className="field" defaultValue="">
            <option value="">Peu importe</option>
            {VERSIONS.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
