// Why a climber may report a photo: [what content_reports stores (0156), what the button says]. Shared by the route
// photo viewer and the area photo viewer, so the two never offer different reasons.
/** @type {ReadonlyArray<readonly [string, string]>} */
export const PHOTO_REPORT_REASONS = [
  ["not_this_route", "Not this route"],
  ["inappropriate", "Inappropriate"],
  ["not_their_photo", "Not their photo"],
  ["other", "Something else"],
];
