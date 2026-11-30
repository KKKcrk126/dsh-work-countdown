/**
 * Host half of the work-countdown bundle.
 *
 * The browser half (`./client`) owns the entire interface: the sidebar entry,
 * the countdown page it opens, and the always-visible footer readout. The Host
 * half exists because a bundle row must resolve to a real module; it registers
 * nothing, opens no route, and touches no file, so removing this bundle leaves
 * no Host residue behind.
 *
 * @returns nothing; there is no Host-side behaviour to register.
 */
export function apply() {}
