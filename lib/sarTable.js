// Hands the county dispatch lines to lib/rescueCounty.js. Imported for that effect by the modules that print one: the
// route page and the printed route sheet, neither of them in the first download.
import { SAR_BY_COUNTY } from "./sarByCounty.js";
import { setSarTable } from "./rescueCounty.js";
setSarTable(SAR_BY_COUNTY);
