const fs=require("fs");const L=n=>JSON.parse(fs.readFileSync(`batch-r${n}.json`,"utf8"));const S=(n,b)=>fs.writeFileSync(`batch-r${n}.json`,JSON.stringify(b,null,1)+"\n");
const R=(b,id,o,w)=>{if(!b[id].blurb.includes(o))throw new Error(id+": "+o);b[id].blurb=b[id].blurb.replace(o,w)};
let b=L(507);R(b,"wa_sasquatch_boulders","favors thin edges, small crimps and technical face climbing","leans toward small crimps, thin edges and technical face moves");S(507,b);
b=L(509);R(b,"ca_fisherman_s_buttress_area","on the south side of Big Bear Lake","south of Big Bear Lake");R(b,"ca_fisherman_s_buttress_area","Climbing at the main buttress is short and technical, with crimpy moves and thoughtful sequences,","At the main buttress the routes are short, crimpy and technical,");S(509,b);
b=L(508);delete b.ab_the_ghost_north_south_waiporous_creek;(b._skipped=b._skipped||{}).ab_the_ghost_north_south_waiporous_creek="Sources (two SummitPost range pages) could not be read by the copy check; re-source before writing.";S(508,b);
console.log("ok");
