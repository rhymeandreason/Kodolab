/* play, run and lapse: what the model is told, and what the checker holds them to (acts/checks.js). */

export const play = {
  info: { does: 'one of a prop\'s own clips (the catalog lists them). Mashing a bag is play squish', roles: { obj: { is: 'the prop', needs: ['clips'] } }, opts: { clip: 'the clip\'s name (required)', n: 'presses, for a clip that takes n', times: 'the step takes this many clicks; the clip plays n x times presses' } },
  check(args, C, at) {
    const i = C.info(args.obj);
    if (!args.clip) C.err(at, 'play needs clip');
    else if (i && !(args.clip in i.clips)) C.err(`${at}.args.clip`, `'${C.P[args.obj].d.prop}' has no clip '${args.clip}'; it has ${Object.keys(i.clips).join(', ') || 'none'}`);
  },
};

export const run = {
  info: { does: 'operates a device with settings: a heat source (catalog: heats) is set to a temperature and switched on, a lamp (catalog: lights) switched on or off, a centrifuge (catalog: spins) spun at to × g, for secs. What stands in or on a heat source then warms or cools toward it; a container in a lamp\'s beam is lit. A water bath\'s own water warms about 1.5 °C a minute (one on as the bench starts is preheated), and what stands in it follows the water: switch it on well before the tubes go in, or start it on', roles: { obj: { is: 'the device', needs: ['clips'] } }, opts: { to: '°C a heat source is set to, in its range (else its own setpoint)', on: 'false switches it off; true (default) on', secs: 'real seconds it runs, then switches off, played as a wait with a clock (an incubator at 37 °C for 30 minutes is 1800); leave out to leave it on', days: 'the same in days' } },
  check(args, C, at) {
    const p = C.P[args.obj], caps = C.info(args.obj)?.caps || [];
    if (p && p.info && !caps.includes('heats') && !caps.includes('lights') && !caps.includes('spins')) C.err(`${at}.args.obj`, `'${args.obj}' (${p.d.prop}) is no device run can operate: a heat source (heats), a lamp (lights) or a centrifuge (spins)`);
    if (args.on != null && typeof args.on !== 'boolean') C.err(`${at}.args.on`, 'is true or false');
    if (args.to != null && !caps.includes('heats') && !caps.includes('spins')) C.err(`${at}.args.to`, 'to is the °C a heat source is set to, or the × g a centrifuge spins at');
    else if (caps.includes('spins') && args.on !== false && !(args.to > 0 && args.to <= 20000)) C.err(`${at}.args.to`, 'is the × g it spins at, up to 20000');
    else if (args.to != null && args.on === false) C.err(`${at}.args.to`, 'a device switched off has no setting: leave to out');
    else if (args.to != null && caps.includes('heats')) C.setpointIn(`${at}.args.to`, p, args.to);
    for (const k of ['secs', 'days']) if (args[k] != null && !(typeof args[k] === 'number' && args[k] > 0)) C.err(`${at}.args.${k}`, k === 'secs' ? 'is real seconds, a positive number' : 'is days, a positive number');
    if ((args.secs != null || args.days != null) && args.on === false) C.err(at, 'a run for secs switches the device on for that long, then off: leave on out');
    if (args.secs != null && args.days != null) C.err(at, 'give secs or days, not both');
  },
};

export const lapse = {
  info: { does: 'waiting: as long, in real time, as the rules still need (a minute of lysis, five of precipitation), played in a few seconds. On one container, or with no obj on the whole bench: one wait while several containers sit at once. Name the step for what happens during it (the cores soak), not the act of waiting. A clock shows it (yours, else one the page adds beside the container): under a day a timer, running during the wait and holding it after; 1 to 5 days a tear-off day calendar, a page off each day; longer a month calendar, each day crossed off and the month torn off at its end', roles: { obj: { is: 'the container the rules run in; leave it out to wait for the whole bench', needs: ['liquid'] } }, opts: { with: 'an earlier act\'s id: runs alongside it (keep mixing while the minute passes)', secs: 'real seconds of the procedure (a 30 minute soak is 1800), when the protocol sets the time rather than the rule', days: 'the same in days, for a wait of days (seeds germinating for 3 days is 3)' } },
  optional: true,
  check(args, C, at) { if (C.P[args.obj] && !C.isBox(args.obj)) C.err(at, `lapse is on a container; '${args.obj}' is not one`); },
};
