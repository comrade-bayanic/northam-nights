// Title hot-spots: level select hidden behind N, Boss Rush behind O; parried-foes line removed; boss intro wraps on narrow screens
const G = window.__game;
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
const R = {};
const $ = (id)=>document.getElementById(id);

// A. initial state: no boss rush button, level select hidden, no startHint section
R.a = {
  bossRushBtn: !!$("bossRushBtn"),
  levelsHidden: $("startLevels") ? $("startLevels").hidden : null,
  levelsVisibleNow: $("startLevels") ? $("startLevels").offsetParent !== null || getComputedStyle($("startLevels")).display !== "none" : null,
  startHintPresent: !!document.querySelector(".startHint"),
  titleN: !!$("titleN"), titleO: !!$("titleO"),
  titleText: document.querySelector("#startPanel h1").textContent,
};
R.a.levelsVisibleNow = $("startLevels") ? (getComputedStyle($("startLevels")).display !== "none") : null;
if (R.a.bossRushBtn) throw new Error('A: bossRushBtn should be gone');
if (R.a.levelsHidden !== true) throw new Error('A: startLevels should start hidden');
if (R.a.levelsVisibleNow !== false) throw new Error('A: startLevels should not be displayed initially');
if (R.a.startHintPresent) throw new Error('A: startHint section should be removed');
if (!R.a.titleN || !R.a.titleO) throw new Error('A: title hot-spots missing');
if (R.a.titleText !== "NORTHAM NIGHTS") throw new Error('A: title text changed: '+R.a.titleText);

// B. click N: level select revealed (and picker opened where supported)
$("titleN").click();
await sleep(250);
R.b = { levelsHidden: $("startLevels").hidden, disp: getComputedStyle($("startLevels")).display, selVisible: $("levelSelect").offsetParent !== null };
if (R.b.levelsHidden !== false) throw new Error('B: N click did not reveal level select');
if (R.b.disp === "none") throw new Error('B: level select still display:none after N click');

// C. click O: Boss Rush starts (layout 6, rush queue active)
$("titleO").click();
await sleep(600);
R.c = { started: G.state().started, layout: G.state().layout, rush: G.bossRushState() };
if (!R.c.started || R.c.layout !== 6 || !R.c.rush.active) throw new Error('C: O click did not start Boss Rush '+JSON.stringify(R.c));
return R;
