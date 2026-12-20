import { configured, json } from '../lib/whoop.mts'

/** Lets the app know WHOOP sync is set up on this site. */
export default async () => json({ configured: configured() })
