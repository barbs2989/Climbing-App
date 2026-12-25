// src/types/app.ts — what a climb, an area, a crew, a logged climb and a climber look like once they are in the app.
//
// ONE description of each (cleanup item 15). A component says which parts it reads, and keeps its own name for that:
//     type RowClimb = Pick<Climb, "id" | "name" | "grade">;
//     interface CardClimb extends Pick<Climb, "id" | "name"> { matchScore: number }
// Only the fields two or more components read are here; add one when a second component needs it. A field is optional
// and nullable because the database leaves it blank and old saved copies lack it: a component that needs a value checks.
// Start that name with the component's (`DbAreaPickerHit`, not `AreaHit`): the guards read the moved components as one
// text, where a `type` sharing a name with another file's `type` or `interface` cannot be parsed.
// Database rows arrive in snake_case (`AreaRow`); lib/db-route-row.js turns a route row into a `Climb`.

/** A seed row's number or a database id. Compare two with String() on both sides. */
export type Id = string | number;

export interface Climb {
  id: Id;
  name: string;
  grade?: string | null;
  /** trad, sport, toprope, bouldering, alpine, mountaineering, scrambling, ice, mixed, aid (lib/discLabels.js). */
  discipline?: string | null;
  style?: string | null;
  /** The area the climb is filed under: `routes.area_id`. */
  mountainId?: string | null;
  _dbArea?: { name?: string | null } | null;
  pitches?: number | null;
  bolts?: number | string | null;
  stars?: number | null;
  aspect?: string | null;
  sun?: string | null;
  season?: string | null;
  /** Prose sections of the route page. */
  overview?: string | null;
  descentText?: string | null;
  anchor?: string | null;
  fixedGear?: string | null;
  ropeType?: string | null;
  ropeNote?: string | null;
}

/** An `areas` row as the database returns it. */
export interface AreaRow {
  id: string;
  name: string;
  area_type?: string | null;
  /** Ids from the country down to this area, joined with dots. */
  path?: string | null;
  parent_id?: string | null;
  parent_name?: string | null;
  route_count?: number | null;
  /** Names from the country down to this area. */
  trail?: ReadonlyArray<string> | null;
  approach?: string | null;
}

export interface Crew {
  id: Id;
  name: string;
  /** A crew is planned round a climb or, on a crag day, an area. */
  routeId?: string | number | null;
  areaId?: string | null;
  discipline?: string | null;
  /** The days put forward, "YYYY-MM-DD". */
  dates?: ReadonlyArray<string>;
  note?: string | null;
  cap?: number | null;
  archived?: boolean;
  dismissed?: boolean;
  cleared?: boolean;
}

/** One logged climb. */
export interface LogEntry {
  routeId: Id;
  _dbId?: string | null;
  /** "YYYY-MM-DD", or a month when that is all the climber remembers. */
  date?: string | null;
  /** Redpoint, Flash, Summit, Attempt… Which of them finish a climb: lib/ticks.js. */
  tickType?: string | null;
  summited?: boolean | null;
  /** A trip that looked and did not climb. Never counted as a climb. */
  scoutOnly?: boolean | null;
  partners?: ReadonlyArray<string> | null;
  stars?: number | null;
  text?: string | null;
  condTags?: string[] | null;
  gpxName?: string | null;
  user?: string | null;
  avatar?: string | null;
  _authorId?: string | null;
}

/** A climber, you included. */
export interface Climber {
  id: Id;
  name?: string | null;
  username?: string | null;
  /** True when they chose to show their name; otherwise the app shows the username. */
  showName?: boolean | null;
  avatar?: string | null;
  online?: boolean;
  verified?: boolean | null;
  /** From the database, rather than typed in by name. */
  _real?: boolean;
  location?: string | null;
  bio?: string | null;
  level?: string | null;
  years?: number | string | null;
  objectiveIds?: ReadonlyArray<string> | null;
  certifications?: ReadonlyArray<string> | null;
  sportGrade?: string | null;
  tradGrade?: string | null;
  boulderGrade?: string | null;
}
